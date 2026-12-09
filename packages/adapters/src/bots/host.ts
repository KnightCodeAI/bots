// What a bot's harness runs with, in whichever process holds the bot: its agent (the bot's extension and the account's
// models, its actions through the approval gate), its live view written to `bot_frames` for every process's sockets
// (the transcript with its cards, shown again when any process signals the cards changed), and its status and newest
// reply recorded for the account's bot list, each change sent as an account event; its apps' tools, part of the bot's
// extension, which is built again under the same name when any process signals that its apps changed; and its answers
// to chat apps and mail, sent when its work ends. The holder does all of it, so a bot behaves the same on any process.
import { accountModelsWithLocal } from "../desktop/local-models.ts";
import type { DesktopRelay } from "../desktop/relay.ts";
import type { BotMeetingsConfig } from "../meetings/index.ts";
import type { BotHarnessOptions, BotRunner, RunningBot } from "../runs/runner.ts";
import { type InputHooks, wakeRun } from "../runs/wake.ts";
import type { BotsVoice } from "../voice/index.ts";
import { type BotActionsConfig, RUN_KEY, cardsChanged, gateContext, viewExtras } from "./actions.ts";
import { resumeAlongside, startAlongside } from "./alongside.ts";
import { backupModels, fallBack, returnToOwnModel } from "./backup-models.ts";
import { type BotChannelsConfig, channelInputAdmitted, deliverReplies } from "./channels.ts";
import type { CodingStartConfig } from "./coding.ts";
import { returnFromComputer } from "./computer-model.ts";
import type { BotComputersConfig } from "./computers.ts";
import { checkFinished } from "./finish-check.ts";
import { offerFleet } from "./fleet.ts";
import { type Hosted, context, hostContext, lastMaskValues } from "./host-context.ts";
import { hostExtensions } from "./host-extensions.ts";
import { type PushKeys, notifyOwner } from "./inbox.ts";
import { learnFromRun, recallBeforeInput } from "./memory.ts";
import { botRequestAdmitted, chainHop, returnResults } from "./messages.ts";
import { type BotNudgesConfig, resumeObserverCheck, startObserverCheck } from "./nudges.ts";
import type { BotPaymentsConfig } from "./payments.ts";
import { rearmBot, routineInputAdmitted, routineOutcome, storeWake } from "./routines.ts";
import { reviewSkills } from "./skill-review.ts";
import { isOutside, noteChecker } from "@bots/core/approvals";
import { planCovered, recordUsage, usageByModel } from "@bots/core/billing";
import { dispatchReady, ticketPrompt } from "@bots/core/board";
import {
	type ModelsConfig,
	botModel,
	meta,
	noteActivity,
	noteBotSaid,
	noteCurrentTime,
	quickToAnswer,
	setBotStatus,
	setMeta,
} from "@bots/core/bots";
import type { ConnectorsConfig } from "@bots/core/connectors";
import { refreshRoutineWidgets } from "@bots/core/pages";
import { stepLines } from "@bots/core/skills";
import { LiveView, type ViewExtras, addHostEntry } from "@bots/core/threads";
import { accountCredentials, scrub, vaultDelete } from "@bots/core/vault";
import type { WebAccess } from "@bots/core/web";
import { type Fanout, appendAccountEvent, appendFrame, latestFrameVersion, topics } from "@bots/db";
import type { ObjectStorage } from "@bots/ports";
import { type ServerFrame, encodeFrame, previewLine } from "@bots/protocol";
import { type Wake, createRegistry } from "@knightcode/durable";
import pg from "pg";

/** The runner hooks of the bot host; pass them to `createBotRunner` (with the inputs' hooks after `onOpen`). */
export interface BotHost {
	/** Around each input the holder takes: recall before it, a chat's reply and a routine's grant after it. */
	inputHooks: InputHooks;
	harnessOptions(botId: string, accountId: string): Promise<BotHarnessOptions>;
	onOpen(bot: RunningBot): Promise<void>;
	onWake(bot: RunningBot, wake: Wake): Promise<void>;
	onClose(bot: RunningBot): Promise<void>;
	/** The bot's tools for its settings screen (not its apps', and update_bot is always on), each on or off. */
	toolChoices(botId: string, accountId: string): Promise<{ name: string; description: string; enabled: boolean }[]>;
}

/** What the bots run with besides the database: the account's models, the file store's object storage and key. */
export interface BotHostConfig {
	/** Preparation sources beside each bot's own (the evals' made-up systems); none in a deployment. */
	observations?: BotNudgesConfig["observations"];
	models: ModelsConfig;
	storage: ObjectStorage;
	/** The key-encryption key (ENCRYPTION_KEY). */
	kek: CryptoKey;
	/** Where the holder hears that a bot's cards changed, from any process. */
	fanout: Pick<Fanout, "subscribe">;
	/** Adapters for outward actions other topics register, by tool. */
	adapters?: BotActionsConfig["adapters"];
	/** Queues the backup delivery of approved actions. */
	jobs: BotActionsConfig["jobs"];
	/** Tells a bot something for the model only (an allowed action failed); see `BotActionsConfig.tellBot`. */
	tellBot?: BotActionsConfig["tellBot"];
	/** The account's connectors: the bot's app tools and their adapters. Without it a bot has no apps. */
	connectors?: Omit<ConnectorsConfig, "database" | "storage">;
	/** The chat apps and mail: answers go back to the chat they came from, send_email delivers. */
	channels?: BotChannelsConfig;
	/** The runner the bots run in: a routine fires through it, and a run's grant is read from its harness. */
	runner(): BotRunner;
	/** The GitHub App, for the bot's comments posted as the app. */
	githubApp?: BotActionsConfig["githubApp"];
	/** Web Push: a bot finishing or needing input pushes to the owner's devices. */
	push?: PushKeys;
	/** Payments and bank data: buy and bank_accounts where they are offered, and a purchase's delivery. */
	payments?: BotPaymentsConfig;
	/** The owner's desktop app, reached through the relay: run_on_my_computer and local models. Without it, neither. */
	desktop?: DesktopRelay;
	/** The computers: a bot with computer access gets its shell, files, browser and desktop. Without it, none. */
	computers?: BotComputersConfig;
	/** Development only: local origins vault credentials may be used with over plain HTTP. */
	devVaultOrigins?: readonly string[];
	/** Coding runs on the bots' computers: start_coding_task for a bot with computer access. */
	coding?: CodingStartConfig;
	/** The operator's key for web search (EXA_API_KEY); without it search is keyless and rate limited. */
	searchKey?: string;
	/** Tests and evals only: how the web tools reach the web, in place of the public internet. */
	web?: Pick<WebAccess, "transport" | "resolve" | "fetch">;
	/** Meetings: the meeting-bot service (joining calls) and where recordings are transcribed. */
	meetings?: BotMeetingsConfig;
	/** Speech with the owner's own AI keys: send_voice_note. Without it, no voice notes. */
	voice?: BotsVoice;
}

/** The host over `pool`. */
export function createBotHost(pool: pg.Pool, config: BotHostConfig): BotHost {
	const ctx = hostContext(pool, config);
	const {
		database,
		actions,
		routines,
		alongsideFor,
		memoryConfig,
		nudges,
		observers,
		messages,
		fallBackConfig,
		hosted,
		delivering,
		opening,
		settingsOf,
		modelRefresh,
		choices,
		progressAt,
		startQuickUpdates,
		slowSaid,
		aliveAt,
		computers,
		computerOf,
	} = ctx;
	const { extensionsOf } = hostExtensions(ctx);

	return {
		/** The bot's tools for its settings screen (not its apps', and update_bot is always on), each on or off. */
		async toolChoices(botId: string, accountId: string) {
			// Built now, so a bot that has not run since it changed lists its tools as they are.
			await extensionsOf(botId, accountId);
			const off = new Set((await settingsOf(botId, accountId)).disabledTools ?? []);
			return (choices.get(botId) ?? []).map((tool) => ({ ...tool, enabled: !off.has(tool.name) }));
		},
		inputHooks: {
			beforeSubmit: async (bot, input) => {
				// The present moment, ahead of the input (it changes every turn, so it stays out of the cached prompt).
				await noteCurrentTime(database, bot, input.requestId, async (note) => {
					const root = await bot.harness.root(context);
					await root.submit(
						{
							type: "write",
							requestId: note.requestId,
							entry: { kind: note.kind, model: [{ role: "user", content: note.text, timestamp: Date.now() }] },
						},
						context,
					);
				});
				// A run starting on an idle bot starts on its own model, not a backup an earlier run fell back to.
				if (!bot.harness.wake().active) {
					// The browser steps a task saves are this run's.
					computers.get(bot.botId)?.newRun();
					await returnFromComputer(database, bot);
					await returnToOwnModel(fallBackConfig, bot);
				}
				await offerFleet(actions, bot, input);
				await recallBeforeInput(memoryConfig, bot, input);
			},
			observe: async (bot, input) => {
				if (!observers.has(bot.botId)) await extensionsOf(bot.botId, bot.accountId);
				await startObserverCheck(nudges, bot, input, observers.get(bot.botId)!);
			},
			// A routine due while the chat is busy runs beside it, with the chat's own tools.
			alongside: async (bot, input) => {
				const extensions = opening.get(bot.botId)?.extensions ?? (await extensionsOf(bot.botId, bot.accountId));
				await startAlongside(alongsideFor(bot.accountId), bot, input, extensions);
			},
			onAdmitted: async (bot, input, id) => {
				await channelInputAdmitted(database, bot, input, id);
				await routineInputAdmitted(database, bot, input, id);
				await botRequestAdmitted(database, bot, input, id);
			},
		},
		async harnessOptions(botId, accountId) {
			const registry = createRegistry();
			const extensions = await extensionsOf(botId, accountId);
			for (const extension of extensions) registry.install(extension);
			// The observer conversation's extension, which the chat's agent never takes.
			registry.install(observers.get(botId)!);
			opening.set(botId, { extensions, registry });
			const localConfig = {
				pool,
				database,
				kek: config.kek,
				models: config.models,
				...(config.desktop ? { relay: config.desktop } : {}),
			};
			const models = await accountModelsWithLocal(localConfig, accountId);
			// The owner's local model servers changed: this bot's models follow from its next request.
			modelRefresh.get(botId)?.();
			modelRefresh.set(
				botId,
				config.fanout.subscribe(topics.accountModels(accountId), () => {
					void accountModelsWithLocal(localConfig, accountId)
						.then((fresh) => {
							for (const provider of models.getProviders())
								if (provider.id.startsWith("local-")) models.deleteProvider(provider.id);
							for (const provider of fresh.getProviders())
								if (provider.id.startsWith("local-")) models.setProvider(provider);
						})
						.catch((error: unknown) => console.error(`bot ${botId}: local models`, error));
				}),
			);
			// The account's own provider credentials: a connected provider answers, an OAuth sign-in refreshes as needed.
			return {
				// A model that sends nothing for a while goes to a backup when there is one; else the chat says it is slow.
				models: quickToAnswer(models, {
					onSilent: async (model, waitedMs) => {
						const next = await database.account(accountId, async (sql) => {
							const tried = JSON.parse((await meta(sql, botId, "backup_tried")) || "[]") as string[];
							return (await backupModels(sql, accountId)).find(
								(backup) =>
									`${backup.provider}/${backup.modelId}` !== `${model.provider}/${model.id}` &&
									!tried.includes(`${backup.provider}/${backup.modelId}`),
							);
						});
						if (next) return "switch";
						if (slowSaid.get(botId) === model.id) return "wait";
						slowSaid.set(botId, model.id);
						await database.account(accountId, (sql) =>
							addHostEntry(sql, accountId, botId, {
								kind: "event",
								id: `event-${crypto.randomUUID()}`,
								text: `${model.name} has sent nothing for ${Math.round(waitedMs / 1000)} seconds; still waiting. A backup model (Settings, Models) would take over next time.`,
								createdAt: Date.now(),
							}),
						);
						await cardsChanged(pool, botId);
						return "wait";
					},
				}),
				registry,
				// Shell and file tools run on the bot's computer, as its own OS user, when it has access.
				env: async () =>
					(await settingsOf(botId, accountId)).computerAccess ? (await computerOf(botId, accountId))?.env : undefined,
			};
		},

		async onOpen(bot) {
			const { botId, accountId, harness } = bot;
			const { extensions, registry } = opening.get(botId)!;
			opening.delete(botId);
			// A preparation check that outlived the process that started it is followed here.
			void resumeObserverCheck(nudges, bot).catch((error: unknown) =>
				console.error(`bot ${botId}: preparation check`, error),
			);
			// So is a routine that was running beside the chat.
			void resumeAlongside(alongsideFor(bot.accountId), bot).catch((error: unknown) =>
				console.error(`bot ${botId}: routine beside the chat`, error),
			);
			const model = await database.account(accountId, (sql) => botModel(sql, botId));
			const settings = await settingsOf(botId, accountId);
			// Created on the bot's first open with its model; afterwards the stored agent stands and changes arrive as
			// inputs (`configure`), so a reopened bot keeps what it was told.
			const root = await harness.root(context, {
				agent: {
					...(model ? { model } : {}),
					...(settings.thinking ? { thinkingLevel: settings.thinking as never } : {}),
					extensions,
				},
			});
			// The stored agent keeps the extensions it was created with: a bot made before one existed gets it added.
			const selected = new Set((await root.agent(context)).extensions.map((extension) => extension.name));
			const missing = extensions.filter((extension) => !selected.has(extension.name));
			if (missing.length > 0) await root.configure({ extensions: { add: missing } }, context);
			// The cards are read from Postgres before each projection that may change them; LiveView reads them synchronously.
			let extras: ViewExtras = await viewExtras(database, accountId, botId);
			const live = new LiveView(
				(query, limit, ctx) => root.entries(query, limit, undefined, ctx),
				() => {
					// The values the bot's last request read: the streamed answer is masked with them.
					const secrets = [...lastMaskValues(accountId)];
					return secrets.length > 0 ? { ...extras, mask: (text: string) => scrub(text, secrets) } : extras;
				},
			);
			// Versions continue after the newest stored one, so no socket mistakes this view's frames for older ones.
			live.version = Math.max(live.version, (await latestFrameVersion(pool, accountId, botId)) + 1);
			const watch = await root.watch(context);
			const entry: Hosted = {
				stopWatch: () => watch.stop(),
				stopCards: () => undefined,
				stopTools: () => undefined,
				writing: Promise.resolve(),
				responses: [],
				view: () => live.view,
				recentAcks: [],
			};
			hosted.set(botId, entry);
			const write = (frame: ServerFrame & { version: number }, kind: "view" | "ops") => {
				entry.writing = entry.writing
					.then(() => appendFrame(pool, accountId, botId, { version: frame.version, kind, frame: encodeFrame(frame) }))
					.catch((error: unknown) => console.error(`bot ${botId}: a frame was not stored`, error));
				return entry.writing;
			};
			live.update(watch.value);
			// A window that starts inside a run reaches back to its input, so the run keeps its row.
			await live.startAtInput(context);
			live.refresh();
			// The base every socket starts from: a full view at this instance's first version.
			await write({ type: "view", botId, version: live.version, view: live.view }, "view");
			// Awaiting each write is the backpressure: changes committed meanwhile arrive folded into the next call, so a
			// fast stream becomes fewer, larger frames rather than a queue of transactions.
			watch.start(async (call) => {
				if (call.kind !== "value") return;
				const delivery = live.update(call.value);
				if (delivery) await write({ ...delivery, botId } as ServerFrame & { version: number }, delivery.type);
			});
			// A card asked or answered anywhere: read the cards again and send what changed, in turn with the frames above.
			let refreshing = Promise.resolve();
			entry.stopCards = config.fanout.subscribe(topics.botCards(botId), () => {
				refreshing = refreshing
					.then(async () => {
						extras = await viewExtras(database, accountId, botId);
						const delivery = live.refresh();
						if (delivery) await write({ ...delivery, botId } as ServerFrame & { version: number }, delivery.type);
					})
					.catch((error: unknown) => console.error(`bot ${botId}: cards were not refreshed`, error));
			});
			// Its apps changed anywhere (the owner's settings, use_app): its app tools are built again, one rebuild at a time.
			let rebuilding = Promise.resolve();
			entry.stopTools = config.fanout.subscribe(topics.botTools(botId), () => {
				rebuilding = rebuilding
					// The bot's extension again, under its own name: a stored conversation resolves it by name.
					.then(async () => registry.install((await extensionsOf(botId, accountId))[0]!))
					.catch((error: unknown) => console.error(`bot ${botId}: its apps were not reloaded`, error));
			});
		},

		async onWake(bot, wake) {
			const { botId, accountId } = bot;
			// Every start and end of work passes here, so the bot list hears both at once, and the newest reply first.
			const status = wake.active ? "working" : "idle";
			const changed = await database.account(accountId, (sql) => setBotStatus(sql, accountId, botId, status));
			if (changed) await appendAccountEvent(pool, accountId, { kind: "bot-status", botId, status });
			const entry = hosted.get(botId);
			const reply = wake.active ? undefined : entry?.lastReply;
			// A run another bot's message started is bots talking: the owner is not pinged for it, and the sidebar keeps the
			// "Message from" line. Its answer to a result (what it asked another bot for came back) is for the owner.
			const bySomeBot =
				reply !== undefined &&
				(await chainHop(database, accountId, botId)) > 0 &&
				(await database.account(accountId, (sql) => meta(sql, botId, "chain_intent"))) !== "result";
			const preview = reply && !bySomeBot ? previewLine(reply) : undefined;
			if (entry && !wake.active) {
				entry.lastReply = undefined;
				entry.quiet = false;
				entry.stopUpdates?.();
				entry.stopUpdates = undefined;
				entry.runsEnded = (entry.runsEnded ?? 0) + 1;
			}
			// Work starting on the owner's message: quick updates in the bot's name while it runs (not for a routine's
			// run, bots talking, or when the owner turned them off).
			if (entry && wake.active && !entry.stopUpdates && entry.view)
				await startQuickUpdates(entry, accountId, botId).catch((error: unknown) =>
					console.error(`bot ${botId}: quick updates`, error),
				);
			if (preview && reply) {
				const at = Date.now();
				await database.account(accountId, async (sql) => {
					await noteActivity(sql, accountId, botId, preview, at);
					// What the owner's next message answers, for Auto-Review: a bare "yes" means what this proposed.
					await noteBotSaid(sql, accountId, botId, reply);
				});
				await appendAccountEvent(pool, accountId, { kind: "bot-activity", botId, preview, at });
			}
			// The alarm: stored so any process can arm it again, and armed now from it and the routines' deadlines.
			await storeWake(database, accountId, botId, wake);
			await rearmBot(routines, accountId, botId);
			if (wake.active) return;
			// Work done: a tab video still running ends and goes to the chat, then the computer may sleep once nothing else
			// holds it.
			const computer = computers.get(botId);
			void (async () => {
				await computer?.finishRecording().catch((error: unknown) => console.error(`bot ${botId}: tab video`, error));
				await computer?.release();
			})();
			// The next run starts its own count of quiet time, and credentials the owner gave for this task only are
			// deleted now its work has ended.
			aliveAt.delete(botId);
			await database
				.account(accountId, async (sql) => {
					await sql.query("DELETE FROM bot_meta WHERE bot_id = $1 AND key IN ('progress_at', 'stuck_reminded')", [
						botId,
					]);
					const ids = JSON.parse((await meta(sql, botId, "once_secrets")) || "[]") as string[];
					if (ids.length === 0) return;
					await setMeta(sql, accountId, botId, "once_secrets", "");
					for (const id of ids) await vaultDelete(sql, accountId, id);
				})
				.catch((error: unknown) => console.error(`bot ${botId}: end of work`, error));
			// What the run spent, per model, for the usage page; a routine's run counts for its routine. A model reached
			// through a subscription sign-in costs nothing per token: the plan covers it, so it shows no dollar cost.
			const responses = entry?.responses.splice(0) ?? [];
			const deltas = usageByModel(responses);
			// Its tool steps, for skills proposed from its work.
			const steps = stepLines(responses);
			const stopReason = (responses.at(-1) as { stopReason?: string } | undefined)?.stopReason;
			if (deltas.length > 0)
				await (async () => {
					const plans = new Set(
						(await accountCredentials(database, config.kek, accountId).list())
							.filter((item) => item.type === "oauth")
							.map((item) => item.providerId),
					);
					await database.account(accountId, async (sql) => {
						const routine = JSON.parse((await meta(sql, botId, "routine_input")) || "null") as {
							routineId?: string;
						} | null;
						await recordUsage(
							sql,
							accountId,
							planCovered(deltas, plans).map((delta) => ({
								...delta,
								botId,
								...(routine?.routineId ? { routineId: routine.routineId } : {}),
							})),
						);
					});
				})().catch((error: unknown) => console.error(`bot ${botId}: usage`, error));
			// Work done: the chats it answered hear the answer, and a routine's run is settled. One pass at a time, so an
			// answer is sent once.
			const channels = config.channels;
			// The finish check sent the bot on: the owner is pinged, and the board hands it work, when that run ends.
			let goingOn = false;
			// The run was a routine's: its answer is a routine report, for the owner's notification choices.
			let byRoutine = false;
			const next = (delivering.get(botId) ?? Promise.resolve())
				.then(() => (channels ? deliverReplies(database, channels, bot) : undefined))
				.catch((error: unknown) => console.error(`bot ${botId}: chat replies`, error))
				// A run the model did not answer goes to the account's next backup model before anything else.
				.then(() => fallBack(fallBackConfig, bot))
				.catch((error: unknown) => {
					console.error(`bot ${botId}: backup model`, error);
					return false;
				})
				.then(async (continued) => {
					if (continued) return { continued };
					const routineId = await routineOutcome(routines, bot, reply);
					byRoutine = routineId !== undefined;
					// A task the owner gave that ended with work left goes on, once the check says so (not a routine's run,
					// nor bots talking).
					if (routineId || bySomeBot) return { routineId };
					const more = await checkFinished({ ...memoryConfig, pool, runner: config.runner }, bot, {
						reply,
						steps,
						stopReason,
					}).catch((error: unknown) => {
						console.error(`bot ${botId}: finish check`, error);
						return false;
					});
					goingOn = more;
					return { continued: more };
				})
				// A routine's answer is its latest output, which the owner's page widgets read (no model call).
				.then(async ({ routineId }: { routineId?: string; continued?: boolean } = {}) => {
					if (!routineId || !reply) return;
					const pages = await database.account(accountId, (sql) =>
						refreshRoutineWidgets(sql, accountId, `${botId}/${routineId}`, reply),
					);
					for (const page of pages)
						await appendAccountEvent(pool, accountId, { kind: "page", pageId: page.id, version: page.version });
				})
				.catch((error: unknown) => console.error(`bot ${botId}: routine outcome`, error))
				// The run answered: the owner's devices hear it (held while they are active).
				.then(() =>
					reply && !bySomeBot && !goingOn
						? notifyOwner(actions, accountId, botId, "finish", reply, byRoutine ? "routines" : "replies")
						: undefined,
				)
				.catch((error: unknown) => console.error(`bot ${botId}: notify`, error))
				// Requests from other bots that this run answered: their results go back.
				.then(() => returnResults(messages, bot))
				.catch((error: unknown) => console.error(`bot ${botId}: bot results`, error))
				// Memory learns from the run (once per run, however many wakes end it).
				.then(async () =>
					learnFromRun(
						memoryConfig,
						bot,
						await database.account(accountId, (sql) => isOutside(sql, botId, RUN_KEY)),
						noteChecker(gateContext(actions, accountId, botId)),
					),
				)
				.catch((error: unknown) => console.error(`bot ${botId}: after run`, error))
				// A skill proposed from its recent work, when the owner asked for that and enough work has gathered.
				.then(async () => void (await reviewSkills({ ...memoryConfig, pool }, accountId, botId, steps)))
				.catch((error: unknown) => console.error(`bot ${botId}: skill review`, error))
				// Free again: a ready ticket on the board with nobody on it may come to this bot (or another free one).
				.then(async () => {
					if (goingOn) return;
					const handed = await database.account(accountId, (sql) =>
						dispatchReady(sql, accountId, { justFinished: botId }),
					);
					if (handed.length > 0) await appendAccountEvent(pool, accountId, { kind: "board" }).catch(() => undefined);
					for (const { ticket, botId: to } of handed)
						await wakeRun(pool, config.runner(), accountId, to, {
							requestId: `ticket:${ticket.id}:${ticket.updatedAt}`,
							content: ticketPrompt(ticket, "The board"),
							whenBusy: "followUp",
						});
				})
				.catch((error: unknown) => console.error(`bot ${botId}: board`, error));
			delivering.set(botId, next);
			await next;
			if (delivering.get(botId) === next) delivering.delete(botId);
		},

		async onClose(bot) {
			modelRefresh.get(bot.botId)?.();
			modelRefresh.delete(bot.botId);
			progressAt.delete(bot.botId);
			aliveAt.delete(bot.botId);
			await computers.get(bot.botId)?.release();
			computers.delete(bot.botId);
			const entry = hosted.get(bot.botId);
			hosted.delete(bot.botId);
			if (!entry) return;
			entry.stopUpdates?.();
			entry.stopUpdates = undefined;
			entry.runsEnded = (entry.runsEnded ?? 0) + 1;
			entry.stopCards();
			entry.stopTools();
			await entry.stopWatch();
			await entry.writing;
		},
	};
}
