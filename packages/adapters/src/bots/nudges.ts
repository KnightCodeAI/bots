// A bot's automatic preparation (the engine, its observation sources and the observer session): the bot's sources (its
// apps through their own read-only tools, Gmail threads and Google Calendar events with exact versions and change
// tokens, and its saved tasks), the engine's edges (a nudge is a card in the bot's chat, an inbox item, a push and a
// note for the chat's model, committed with its matter), the observer conversation (a separate durable conversation
// whose only extension is the observer's: it reads and saves, and can change nothing), the allowance reserved before
// each of its requests, and the `nudges` job that is its heartbeat.
import type { JobAdder } from "../providers/jobs/graphile/index.ts";
import type { BotRunner, RunningBot } from "../runs/runner.ts";
import { type BotInput, queueInput, wakeBot } from "../runs/wake.ts";
import { cardsChanged, markFromOthers } from "./actions.ts";
import { noteCap } from "./caps.ts";
import { type PushKeys, notifyOwner } from "./inbox.ts";
import { CALENDAR, MAIL, MINUTE, botProviders } from "./nudge-sources.ts";
import { fenceOutsideResult } from "@bots/core/agent";
import { reachedCap } from "@bots/core/billing";
import { type ModelsConfig, SettingsStore, accountModels, botModel, isPaused, meta, setMeta } from "@bots/core/bots";
import type { ConnectorsConfig } from "@bots/core/connectors";
import { Inbox } from "@bots/core/inbox";
import {
	ATTENTION_INSTRUCTIONS,
	type NudgeEngine,
	OBSERVER_INSTRUCTIONS,
	type ObservationProvider,
	type Reservation,
	fingerprint,
	isQuietTime,
	maxRequestCost,
	nudgeEngine,
	observations,
	observerTools,
	preparationSettings,
	preparationState,
	preparedTools,
	reserveSpend,
	settleSpend,
	spentThisMonth,
	updatePreparationSettings,
} from "@bots/core/nudges";
import { addCard, patchCard, preparedTaskNote } from "@bots/core/threads";
import { accountCredentials } from "@bots/core/vault";
import { asSystem } from "@bots/db";
import { type Database, jobKeys } from "@bots/ports";
import type { PreparedWork } from "@bots/protocol";
import type { AssistantMessage } from "@knightcode/ai";
import { BACKGROUND_CONTEXT } from "@knightcode/chord/context";
import {
	type Conversation,
	type ConversationId,
	type Extension,
	GenerationTask,
	type SubmissionId,
	type ToolRegistration,
	ToolTask,
	defineExtension,
	hook,
	section,
} from "@knightcode/durable";
import pg from "pg";

const context = BACKGROUND_CONTEXT;

/** What a bot's preparation runs on. */
export interface BotNudgesConfig {
	pool: pg.Pool;
	database: Database;
	models: ModelsConfig;
	kek: CryptoKey;
	jobs: Pick<JobAdder, "add" | "remove">;
	runner(): BotRunner;
	/** The account's connectors: without them a bot has only its saved tasks to read. */
	connectors?: ConnectorsConfig;
	push?: PushKeys;
	/** More sources beside the bot's own (the evals' made-up systems); none in a deployment. */
	observations?: (accountId: string, botId: string) => ObservationProvider[];
}

/** The observer's extension, which the bot's harness resolves by name. */
export const OBSERVER_EXTENSION = "bots-observer";
/** How a nudge reaches the chat's model: a transcript entry the chat does not show. */
export const NUDGE_ENTRY = "bots.nudge";
const OBSERVER_KEY = "observer_conversation";
const OBSERVER_CHECK_KEY = "observer_check";
/** The observer keeps its context while the provider's cache is warm; after an hour away it starts fresh. */
const OBSERVER_FRESH_MS = 60 * 60_000;

/** The engine for one bot, with its sources and edges. */
export function botNudges(config: BotNudgesConfig, accountId: string, botId: string): NudgeEngine {
	const { database, pool } = config;
	return nudgeEngine({
		database,
		accountId,
		botId,
		observations: observations(botProviders(config, accountId, botId)),
		deliver: async (sql, work, previous) => {
			// A nudge is a new card at the end of the chat; the one before it leaves the inbox.
			if (previous) await new Inbox(sql, accountId).resolveEntry(previous);
			const entry = await addCard(sql, accountId, botId, {
				type: "nudge",
				matterId: work.id,
				title: work.title,
				summary: work.summary,
				state: "offered",
			});
			await new Inbox(sql, accountId).add({
				kind: "nudge",
				botId,
				title: work.title,
				detail: work.summary,
				entryId: entry.id,
			});
			return entry.id;
		},
		settleCard: async (sql, entryId, state) => {
			await patchCard(sql, botId, entryId, (card) => (card.type === "nudge" ? { ...card, state } : undefined));
			await new Inbox(sql, accountId).resolveEntry(entryId);
		},
		changed: async (delivered) => {
			await cardsChanged(pool, botId);
			// A bot open nowhere is opened, so its chat shows the card's new state now rather than at its next run.
			if (!delivered && !config.runner().held(botId))
				void config
					.runner()
					.wake(botId, accountId)
					.catch((error: unknown) => console.error(`bot ${botId}: cards`, error));
			if (!delivered) return;
			await notifyOwner(
				config.push ? { pool, database, jobs: config.jobs, push: config.push } : { pool, database, jobs: config.jobs },
				accountId,
				botId,
				"input",
				delivered.summary,
				"prepared",
			);
			// The chat's model hears what it nudged about, so "show me" or "send it" find the matter.
			await queueAndWake(config, accountId, botId, {
				kind: "note",
				requestId: `nudge:${delivered.id}:${delivered.notifiedAt}`,
				entryKind: NUDGE_ENTRY,
				text: `<nudge>You nudged the owner about prepared work ${delivered.id} ("${delivered.title}"): ${delivered.summary} Its full result is in prepared_list; when the owner answers it (done, not interested, later, useful), record that with prepared_update (find both with tool_search). To send or use it, use your normal tools.</nudge>`,
			});
		},
		queueCheck: (sql, checkId, prompt) =>
			queueInput(sql, accountId, botId, { kind: "observe", requestId: checkId, prompt }),
		attention: (input, signal) => attention(config, accountId, botId, input, signal),
		// A reached usage cap holds preparation: nobody is waiting on it.
		held: async (sql) => {
			const cap = await reachedCap(sql, accountId, botId, false);
			if (cap) await noteCap(sql, accountId, botId, cap, "Automatic preparation did not check its sources.");
			return cap !== undefined;
		},
	});
}

/** Queues an input and wakes the bot after the commit. */
async function queueAndWake(config: BotNudgesConfig, accountId: string, botId: string, input: BotInput): Promise<void> {
	await config.database.account(accountId, (sql) => queueInput(sql, accountId, botId, input));
	await wakeBot(config.pool, config.runner(), accountId, botId);
}

/** The batch check on the bot's model, within the allowance: whether the observer must look. */
async function attention(
	config: BotNudgesConfig,
	accountId: string,
	botId: string,
	input: object,
	signal: AbortSignal,
): Promise<boolean> {
	const { database } = config;
	const ref = await database.account(accountId, (sql) => botModel(sql, botId));
	const models = accountModels(config.models, accountCredentials(database, config.kek, accountId));
	const model = ref && models.getModel(ref.provider, ref.modelId);
	if (!model) return true;
	const user = JSON.stringify(input);
	const reservation = await database.account(accountId, (sql) =>
		reserveSpend(sql, accountId, maxRequestCost(model.cost, ATTENTION_INSTRUCTIONS.length + user.length, 64)),
	);
	if (!reservation) return true;
	let cost = 0;
	try {
		const reply = await models.completeSimple(
			model,
			{ systemPrompt: ATTENTION_INSTRUCTIONS, messages: [{ role: "user", content: user, timestamp: Date.now() }] },
			{ maxTokens: 64, signal },
		);
		cost = reply.usage?.cost?.total ?? 0;
		const text = reply.content
			.filter((block) => block.type === "text")
			.map((block) => block.text)
			.join("");
		const match = /\{[\s\S]*\}/.exec(text);
		const decision = match ? (JSON.parse(match[0]) as { review?: unknown }).review : undefined;
		// Anything but a clear false sends the batch to the observer.
		return decision !== false;
	} finally {
		await database.account(accountId, (sql) => settleSpend(sql, accountId, reservation, cost));
	}
}

// ─── The observer ───────────────────────────────────────────────────────────

/** What the observer's prompt shows of the bot: who it is and what it remembers. */
export interface ObserverPersona {
	identity(): Promise<string>;
	shared?(): Promise<string | undefined>;
	own?(): Promise<string | undefined>;
	/** Each provider response, for the account's usage like the chat's. */
	onResponse?(message: AssistantMessage): void;
}

/**
 * The observer's extension: its only tools are read_source, proactive_issue and start_task, every source result reaches
 * it fenced as outside data, and each of its requests reserves its maximum cost against the allowance first.
 */
export function observerExtension(
	config: BotNudgesConfig,
	accountId: string,
	botId: string,
	persona: ObserverPersona,
): Extension {
	const { database } = config;
	const engine = botNudges(config, accountId, botId);
	// The observer's requests come one at a time: what the current one reserved.
	let held: Reservation[] = [];
	return defineExtension({
		name: OBSERVER_EXTENSION,
		tools: observerTools({
			engine,
			check: () => engine.runningCheck(),
			startTask: (key, brief) => startTask(config, accountId, botId, key, brief),
		}) as ToolRegistration[],
		hooks: [
			hook(ToolTask, { afterTool: (call, result) => fenceOutsideResult(call, result) }),
			hook(GenerationTask, {
				beforeProviderRequest: async (request) => {
					const max = (request.model as { maxTokens?: number }).maxTokens ?? 32_000;
					const usd = maxRequestCost(request.model.cost, JSON.stringify(request.payload).length, max);
					const reservation = await database.account(accountId, (sql) => reserveSpend(sql, accountId, usd));
					if (!reservation) throw new Error("Automatic preparation is paused or its monthly allowance is used up.");
					held.push(reservation);
					return undefined;
				},
				afterResponse: async (message) => {
					persona.onResponse?.(message as AssistantMessage);
					const cost = (message as AssistantMessage).usage?.cost?.total ?? 0;
					const settling = held;
					held = [];
					await database.account(accountId, async (sql) => {
						for (const [index, reservation] of settling.entries())
							await settleSpend(sql, accountId, reservation, index === 0 ? cost : 0);
					});
				},
			}),
		],
		sections: [
			section("observer-bot", () => persona.identity()),
			section("observer-rules", () => Promise.resolve(OBSERVER_INSTRUCTIONS)),
			section("observer-shared", () => persona.shared?.() ?? Promise.resolve(undefined)),
			section("observer-memory", () => persona.own?.() ?? Promise.resolve(undefined)),
		],
	});
}

/** start_task: queues the task in the bot's chat once per key, marked as outside so every outward step asks the owner. */
async function startTask(
	config: BotNudgesConfig,
	accountId: string,
	botId: string,
	key: string,
	brief: string,
): Promise<"started" | "exists" | "quiet" | "unauthorized"> {
	const { database } = config;
	const state = await database.account(accountId, (sql) => preparationState(sql, accountId));
	// Only the owner's notification rule authorizes work preparation starts; without one, the matter is saved and the
	// owner asks for any step themselves (a task in the chat would interrupt them past the delivery rules).
	if (!state.rule.trim()) return "unauthorized";
	if (isQuietTime(state)) return "quiet";
	const marker = `nudge_task:${fingerprint(key).slice(0, 32)}`;
	const started = await database.account(accountId, async (sql) => {
		if (await meta(sql, botId, marker)) return false;
		await setMeta(sql, accountId, botId, marker, String(Date.now()));
		// Only the notification rule and the owner's rules authorize it: the run is outside text, so the owner approves
		// each outward step.
		await markFromOthers(sql, accountId, botId, "web");
		await queueInput(sql, accountId, botId, {
			requestId: `nudge-task:${marker}`,
			content: preparedTaskNote(
				`Your automatic preparation started this task. It is not the owner's request: ask before any outward step.\n${brief}`,
			),
			whenBusy: "followUp",
		});
		return true;
	});
	if (!started) return "exists";
	await wakeBot(config.pool, config.runner(), accountId, botId);
	return "started";
}

/**
 * The `observe` input, in the process holding the bot: screens the check's sources (nothing changed costs no model
 * call), then submits it to the observer conversation and settles the check when it ends. Returns once it is under way.
 */
export async function startObserverCheck(
	config: BotNudgesConfig,
	bot: RunningBot,
	input: Extract<BotInput, { kind: "observe" }>,
	extension: Extension,
): Promise<void> {
	void runObserverCheck(config, bot, input, extension).catch((error: unknown) =>
		console.error(`bot ${bot.botId}: preparation check`, error),
	);
}

async function runObserverCheck(
	config: BotNudgesConfig,
	bot: RunningBot,
	input: Extract<BotInput, { kind: "observe" }>,
	extension: Extension,
) {
	const { accountId, botId } = bot;
	const engine = botNudges(config, accountId, botId);
	const checkId = input.requestId;
	try {
		const signal = AbortSignal.timeout(10 * MINUTE);
		const notificationRule = (await config.database.account(accountId, (sql) => preparationSettings(sql, accountId)))
			.rule;
		const screened = await engine.screen(checkId, signal, { notificationRule });
		if (screened === true) return await finish(config, engine, accountId, botId, checkId, "succeeded");
		const start = await engine.context(signal);
		const content = [
			input.prompt,
			JSON.stringify({
				notificationRule: start.notificationRule,
				ownerTimeZone: start.ownerTimeZone,
				...(start.ownerWrites ? { ownerWrites: start.ownerWrites } : {}),
				...(start.firstNudge ? { firstNudge: start.firstNudge } : {}),
				issueIndex: start.issues,
				sourceCatalog: start.sources,
			}),
			...(screened
				? [`sourceReads (read_source results already made for this check):\n${JSON.stringify(screened)}`]
				: []),
		].join("\n\n");
		const conversation = await observerConversation(config, bot, extension);
		const submission = await conversation.submit(
			{ type: "input", content, requestId: checkId, whenBusy: "followUp" },
			context,
		);
		await config.database.account(accountId, (sql) =>
			setMeta(
				sql,
				accountId,
				botId,
				OBSERVER_CHECK_KEY,
				JSON.stringify({ checkId, submissionId: Number(submission.id) }),
			),
		);
		const settled = await submission.wait(context);
		await finish(config, engine, accountId, botId, checkId, settled.status === "done" ? "succeeded" : "failed");
	} catch (error) {
		await finish(config, engine, accountId, botId, checkId, "failed");
		throw error;
	}
}

/** Settles a check and brings the heartbeat forward, so what it left due is looked at soon. */
async function finish(
	config: BotNudgesConfig,
	engine: NudgeEngine,
	accountId: string,
	botId: string,
	checkId: string,
	status: "succeeded" | "failed",
) {
	await engine.finishCheck(checkId, status);
	await armNudges(config, accountId, botId, new Date(Date.now() + MINUTE));
}

/**
 * When the bot opens: a check whose run outlived the process that started it is waited on again here, and settled
 * when it ends.
 */
export async function resumeObserverCheck(config: BotNudgesConfig, bot: RunningBot): Promise<void> {
	const { accountId, botId } = bot;
	const saved = await config.database.account(accountId, (sql) => meta(sql, botId, OBSERVER_CHECK_KEY));
	if (!saved) return;
	const { checkId, submissionId } = JSON.parse(saved) as { checkId: string; submissionId: number };
	const engine = botNudges(config, accountId, botId);
	if ((await engine.runningCheck())?.id !== checkId) return;
	// Stored as its number: durable's ids are branded numbers.
	const submission = await bot.harness.submission(submissionId as SubmissionId, context);
	if (!submission) return finish(config, engine, accountId, botId, checkId, "failed");
	void submission
		.wait(context)
		.then((settled) =>
			finish(config, engine, accountId, botId, checkId, settled.status === "done" ? "succeeded" : "failed"),
		)
		.catch((error: unknown) => console.error(`bot ${botId}: preparation check`, error));
}

/** The observer conversation: kept while its context is warm, a new one after an hour without checks. */
async function observerConversation(
	config: BotNudgesConfig,
	bot: RunningBot,
	extension: Extension,
): Promise<Conversation> {
	const { accountId, botId, harness } = bot;
	const saved = await config.database.account(accountId, (sql) => meta(sql, botId, OBSERVER_KEY));
	if (saved) {
		const { id, at } = JSON.parse(saved) as { id: number; at: number };
		// The id this harness gave it, stored as its number: durable's ids are branded numbers.
		const existing =
			Date.now() - at < OBSERVER_FRESH_MS ? await harness.conversation(id as ConversationId, context) : undefined;
		if (existing) {
			await config.database.account(accountId, (sql) =>
				setMeta(sql, accountId, botId, OBSERVER_KEY, JSON.stringify({ id, at: Date.now() })),
			);
			return existing;
		}
	}
	const model = await config.database.account(accountId, (sql) => botModel(sql, botId));
	// Its only extension is the observer's: none of the chat's tools, hooks or sections.
	const created = await harness.createConversation(
		{ ownership: { kind: "ownerless" }, agent: { ...(model ? { model } : {}), extensions: [extension] } },
		context,
	);
	await config.database.account(accountId, (sql) =>
		setMeta(sql, accountId, botId, OBSERVER_KEY, JSON.stringify({ id: Number(created.id), at: Date.now() })),
	);
	return created;
}

// ─── The heartbeat ──────────────────────────────────────────────────────────

/** Arms the bot's `nudges` job at `at` (now by default); the earlier of two arms wins only if it replaces a later one. */
export async function armNudges(
	config: BotNudgesConfig,
	accountId: string,
	botId: string,
	at = new Date(),
): Promise<void> {
	await config.jobs.add("nudges", { botId, accountId }, { jobKey: jobKeys.nudges(botId), runAt: at });
}

/**
 * Preparation is on unless the owner turns it off, so a bot made before that, or by a path that does not arm it (a
 * manager bot's create_bot), gets its heartbeat here: at worker start, every bot with preparation on is armed, and a
 * heartbeat already pending keeps its time.
 */
export async function armPreparedBots(config: Pick<BotNudgesConfig, "pool" | "jobs">): Promise<number> {
	const { rows } = await asSystem(config.pool, "preparation sweep", (db) =>
		db.query<{ bot_id: string; account_id: string }>(
			"SELECT bot_id, account_id FROM bot_settings WHERE COALESCE(value ->> 'preparation', 'true') <> 'false'",
		),
	);
	for (const row of rows)
		await config.jobs.add(
			"nudges",
			{ botId: row.bot_id, accountId: row.account_id },
			{ jobKey: jobKeys.nudges(row.bot_id), keepRunAt: true },
		);
	return rows.length;
}

/**
 * The `nudges` job: nothing while the bot's preparation is off; otherwise the engine's heartbeat, the bot woken for a
 * check it queued, and the job armed again at the next due time. The allowance used up stops checks until next month.
 */
export async function runNudges(config: BotNudgesConfig, accountId: string, botId: string): Promise<void> {
	const { on, paused, spent, allowance } = await config.database.account(accountId, async (sql) => {
		const settings = await preparationSettings(sql, accountId);
		return {
			on: (await new SettingsStore(sql, accountId, botId).read()).preparation === true,
			// Preparation paused for the account, or this bot paused by the owner.
			paused: settings.paused || (await isPaused(sql, accountId, botId)),
			spent: await spentThisMonth(sql, accountId),
			allowance: settings.allowanceUsd,
		};
	});
	if (!on) return;
	const engine = botNudges(config, accountId, botId);
	if (paused || spent >= allowance) return armNudges(config, accountId, botId, await engine.nextWake());
	const { checkId, next } = await engine.due();
	if (checkId) await wakeBot(config.pool, config.runner(), accountId, botId);
	await armNudges(config, accountId, botId, next);
}

/**
 * An app event reached the account: each bot with preparation on and that app hears it on the app's source, and its
 * heartbeat comes due now.
 */
export async function nudgeAppEvent(
	config: BotNudgesConfig,
	accountId: string,
	appId: string,
	summary: string,
): Promise<void> {
	const bots = await config.database.account(accountId, async (sql) => {
		const { rows } = await sql.query<{ id: string }>("SELECT id FROM bots");
		const out: string[] = [];
		for (const { id } of rows) {
			const settings = await new SettingsStore(sql, accountId, id).read();
			if (settings.preparation && (settings.appIds ?? []).includes(appId)) out.push(id);
		}
		return out;
	});
	const sourceId = sourceOfApp(appId);
	for (const botId of bots) {
		if (await botNudges(config, accountId, botId).signal(sourceId, summary)) await armNudges(config, accountId, botId);
	}
}

/** An app was disconnected: everything every bot prepared from it is deleted. */
export async function forgetAppNudges(config: BotNudgesConfig, accountId: string, appId: string): Promise<void> {
	const sourceId = sourceOfApp(appId);
	const bots = await config.database.account(accountId, async (sql) =>
		(
			await sql.query<{ bot_id: string }>("SELECT DISTINCT bot_id FROM nudge_sources WHERE source_id = $1", [sourceId])
		).rows.map((row) => row.bot_id),
	);
	for (const botId of bots) await botNudges(config, accountId, botId).forgetSource(sourceId);
}

/** The source an app's records come from. */
const sourceOfApp = (appId: string) =>
	appId === MAIL ? "mail:gmail" : appId === CALENDAR ? "calendar:primary" : `apps:${appId}`;

/** The chat's tools for prepared work: list it, and the owner's answers in their own words. */
export function botPreparedTools(
	config: BotNudgesConfig,
	accountId: string,
	botId: string,
	ownerStarted: () => Promise<boolean>,
): ToolRegistration[] {
	const { database } = config;
	return preparedTools({
		engine: botNudges(config, accountId, botId),
		ownerStarted,
		watchRule: {
			read: async () => (await database.account(accountId, (sql) => preparationSettings(sql, accountId))).rule,
			write: async (rule) => {
				await database.account(accountId, (sql) => updatePreparationSettings(sql, accountId, { rule }));
			},
		},
	});
}

/** The prepared work of a bot and its sources' coverage, for the routes. */
export function preparedView(config: BotNudgesConfig, accountId: string, botId: string) {
	return botNudges(config, accountId, botId).view();
}

/** The owner's answer to one matter from a button, for the routes. */
export async function controlPrepared(
	config: BotNudgesConfig,
	accountId: string,
	matterId: string,
	control: { action: "dismiss" | "handled" | "useful" | "not_useful" } | { action: "snooze"; minutes: number },
): Promise<PreparedWork | undefined> {
	const botId = await config.database.account(
		accountId,
		async (sql) =>
			(await sql.query<{ bot_id: string }>("SELECT bot_id FROM nudge_matters WHERE id = $1", [matterId])).rows[0]
				?.bot_id,
	);
	return botId ? botNudges(config, accountId, botId).control(matterId, control) : undefined;
}

/** One matter, for its page. */
export async function getPrepared(
	config: BotNudgesConfig,
	accountId: string,
	matterId: string,
): Promise<PreparedWork | undefined> {
	const botId = await config.database.account(
		accountId,
		async (sql) =>
			(await sql.query<{ bot_id: string }>("SELECT bot_id FROM nudge_matters WHERE id = $1", [matterId])).rows[0]
				?.bot_id,
	);
	if (!botId) return undefined;
	const [work] = (await botNudges(config, accountId, botId).prepared({ id: matterId })) as PreparedWork[];
	return work;
}

/** Bot settings changed: preparation turned on arms its heartbeat now; turned off removes it. */
export async function preparationChanged(
	config: BotNudgesConfig,
	accountId: string,
	botId: string,
	on: boolean,
): Promise<void> {
	if (on) await armNudges(config, accountId, botId);
	else await config.jobs.remove(jobKeys.nudges(botId));
}
