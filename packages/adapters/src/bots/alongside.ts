import { BACKGROUND_CONTEXT } from "@knightcode/chord/context";
import { meta, setMeta } from "@bots/core/bots";
import { RoutineStore, settleRunItems, takeRunVerdict } from "@bots/core/routines";
import { addHostEntry, hostEntry, isQuiet, statusOf, viewOfFrames } from "@bots/core/threads";
import { framesSince } from "@bots/db";
import type { Database, Sql } from "@bots/ports";
import type { RoutineRunEntry } from "@bots/protocol";
import type { Extension, SubmissionId } from "@knightcode/durable";
import type pg from "pg";
import type { BotRunner, RunningBot } from "../runs/runner.ts";
import { type BotInput, queueInput, wakeBot } from "../runs/wake.ts";
import { cardsChanged } from "./actions.ts";

const context = BACKGROUND_CONTEXT;

export const ALONGSIDE = "alongside_routine";

const RECENT = 8;

export type AlongsideInput = Extract<BotInput, { kind: "alongside" }>;

type Running = { requestId: string; routineId: string; name: string; submissionId?: number; conversationId?: string };

export interface AlongsideConfig {
	pool: pg.Pool;
	database: Database;
	runner(): BotRunner;
	reported?(
		sql: Sql,
		store: RoutineStore,
		ran: { routineId: string; requestId: string },
		report: string,
	): Promise<(() => Promise<void>) | undefined>;
}

export async function laneBusy(sql: Sql, botId: string): Promise<boolean> {
	return (await meta(sql, botId, "status")) === "working" || Boolean(await meta(sql, botId, ALONGSIDE));
}

export async function alongsideRunning(sql: Sql, botId: string): Promise<boolean> {
	return Boolean(await meta(sql, botId, ALONGSIDE));
}

export async function queueAlongside(
	sql: Sql,
	accountId: string,
	botId: string,
	input: Omit<AlongsideInput, "kind">,
): Promise<void> {
	await setMeta(
		sql,
		accountId,
		botId,
		ALONGSIDE,
		JSON.stringify({ requestId: input.requestId, routineId: input.routineId, name: input.name } satisfies Running),
	);
	await queueInput(sql, accountId, botId, { kind: "alongside", ...input });
}

export async function startAlongside(
	config: AlongsideConfig,
	bot: RunningBot,
	input: AlongsideInput,
	extensions: readonly Extension[],
): Promise<void> {
	const { accountId, botId, harness } = bot;
	const recent = viewOfFrames(await framesSince(config.pool, accountId, botId, undefined))
		.entries.flatMap((entry) =>
			entry.kind === "message" ? [`${entry.role === "user" ? "Owner" : "You"}: ${entry.text.slice(0, 600)}`] : [],
		)
		.slice(-RECENT);
	const content = [
		input.prompt,
		"You are running beside your chat with the owner, which is busy with other work, so this runs on time instead of waiting. When you finish, your final answer is posted in that chat as your message: write it for the owner.",
		...(recent.length ? [`The chat's latest messages, for context:\n${recent.join("\n")}`] : []),
	].join("\n\n");
	const model = await config.database.account(accountId, async (sql) => {
		const { botModel } = await import("@bots/core/bots");
		return botModel(sql, botId);
	});
	const conversation = await harness.createConversation(
		{ ownership: { kind: "ownerless" }, agent: { ...(model ? { model } : {}), extensions: [...extensions] } },
		context,
	);
	const submission = await conversation.submit(
		{ type: "input", content, requestId: input.requestId, whenBusy: "followUp" },
		context,
	);
	await config.database.account(accountId, async (sql) => {
		await sql.query(
			"INSERT INTO run_inputs (request_id, account_id, bot_id, submission_id, grant_json, at) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (request_id) DO UPDATE SET submission_id = excluded.submission_id",
			[
				input.requestId,
				accountId,
				botId,
				String(submission.id),
				input.grant ? JSON.stringify(input.grant) : null,
				Date.now(),
			],
		);
		await setMeta(
			sql,
			accountId,
			botId,
			ALONGSIDE,
			JSON.stringify({
				requestId: input.requestId,
				routineId: input.routineId,
				name: input.name,
				submissionId: Number(submission.id),
				conversationId: String(conversation.id),
			} satisfies Running),
		);
		await addHostEntry(sql, accountId, botId, {
			kind: "routine-run",
			id: runRowId(input.requestId),
			createdAt: Date.now(),
			routineId: input.routineId,
			name: input.name,
			source: input.shown?.source ?? "schedule",
			title: input.shown?.title ?? "Ran on its schedule",
			prompt: input.shown?.prompt ?? "",
			...(input.shown?.appId ? { appId: input.shown.appId } : {}),
			...(input.shown?.event ? { event: input.shown.event } : {}),
			status: "running",
			messages: [],
		} satisfies RoutineRunEntry);
	});
	await cardsChanged(config.pool, botId);
	void settle(config, bot, {
		requestId: input.requestId,
		routineId: input.routineId,
		name: input.name,
		submissionId: Number(submission.id),
	}).catch((error: unknown) => console.error(`bot ${botId}: routine beside the chat`, error));
}

const STATUS_POLL_MS = 2_000;

async function firstStatus(harness: RunningBot["harness"], conversationId: unknown): Promise<string | undefined> {
	const conversation = await harness.conversation(conversationId as never, context).catch(() => undefined);
	const entries = conversation ? (await conversation.entries({}, 200, undefined, context)).items : [];
	for (const entry of entries) {
		const content = (entry.model?.[0] as { content?: unknown } | undefined)?.content;
		const call = Array.isArray(content)
			? (content as { type?: string; name?: string; arguments?: { status?: unknown } }[]).find(
					(block) => block.type === "toolCall" && block.name === "set_status",
				)
			: undefined;
		const label = call ? statusOf(call.arguments?.status) : undefined;
		if (label) return label;
	}
	return undefined;
}

const runRowId = (requestId: string) => `alongside-${requestId}`;

export async function resumeAlongside(config: AlongsideConfig, bot: RunningBot): Promise<void> {
	const saved = await config.database.account(bot.accountId, (sql) => meta(sql, bot.botId, ALONGSIDE));
	if (!saved) return;
	const running = JSON.parse(saved) as Running;
	if (running.submissionId === undefined) return;
	void settle(config, bot, running).catch((error: unknown) =>
		console.error(`bot ${bot.botId}: routine beside the chat`, error),
	);
}

async function settle(config: AlongsideConfig, bot: RunningBot, running: Running): Promise<void> {
	const { accountId, botId, harness } = bot;
	const submission = await harness.submission(running.submissionId as SubmissionId, context);
	let label: string | undefined;
	const conversationId = submission ? (await submission.status(context)).conversationId : undefined;
	const watch = setInterval(() => {
		if (label || conversationId === undefined) return;
		void firstStatus(harness, conversationId)
			.then(async (found) => {
				if (!found || label) return;
				label = found;
				await config.database.account(accountId, async (sql) => {
					const row = await hostEntry(sql, botId, runRowId(running.requestId));
					if (row?.kind === "routine-run" && row.status === "running")
						await addHostEntry(sql, accountId, botId, { ...row, label: found });
				});
				await cardsChanged(config.pool, botId);
			})
			.catch((error: unknown) => console.error(`bot ${botId}: routine beside the chat, status`, error));
	}, STATUS_POLL_MS);
	const settled = submission ? await submission.wait(context).finally(() => clearInterval(watch)) : undefined;
	clearInterval(watch);
	let text = "";
	if (settled?.type === "input") label ??= await firstStatus(harness, settled.conversationId);
	if (settled?.status === "done" && settled.type === "input") {
		const conversation = await harness.conversation(settled.conversationId as never, context).catch(() => undefined);
		const answer = conversation
			? (await conversation.entries({ minEntryId: settled.answer, maxEntryId: settled.answer }, 1, undefined, context))
					.items[0]
			: undefined;
		const message = answer?.model?.[0] as { content?: { type: string; text?: string }[] } | undefined;
		text = (message?.content ?? [])
			.filter((block) => block.type === "text")
			.map((block) => block.text)
			.join("")
			.trim();
	}
	const ok = settled?.status === "done";
	let followUp: (() => Promise<void>) | undefined;
	await config.database.account(accountId, async (sql) => {
		const store = new RoutineStore(sql, accountId, botId);
		const verdict = await takeRunVerdict(sql, botId, running.requestId);
		await settleRunItems(
			sql,
			accountId,
			botId,
			running.routineId,
			running.requestId,
			ok && !(verdict && "failed" in verdict),
		);
		if (ok && ((verdict && "quiet" in verdict) || isQuiet(text))) text = "";
		if (ok) {
			await store.markEnded(running.requestId, false, Date.now(), !text);
			await sql.query("DELETE FROM routine_retries WHERE routine_id = $1", [running.routineId]);
			if (verdict && "failed" in verdict) await store.markFailed(running.requestId, verdict.failed);
			else if (text) followUp = await config.reported?.(sql, store, running, text);
		} else await store.markFailed(running.requestId);
		await sql.query("DELETE FROM run_inputs WHERE request_id = $1", [running.requestId]);
		await setMeta(sql, accountId, botId, ALONGSIDE, "");
		const row = await hostEntry(sql, botId, runRowId(running.requestId));
		const now = Date.now();
		const started: RoutineRunEntry =
			row?.kind === "routine-run"
				? row
				: {
						kind: "routine-run",
						id: runRowId(running.requestId),
						createdAt: now,
						routineId: running.routineId,
						name: running.name,
						source: "schedule",
						title: "Ran on its schedule",
						prompt: "",
						status: "running",
						messages: [],
					};
		const failed = !ok || (verdict !== undefined && "failed" in verdict);
		await addHostEntry(sql, accountId, botId, {
			...started,
			...(label ? { label } : {}),
			status: failed ? "failed" : text ? "done" : "quiet",
			messages: text ? [{ id: `${started.id}-answer`, text, createdAt: now }] : [],
		});
		if (text)
			await queueInput(sql, accountId, botId, {
				kind: "note",
				requestId: `alongside-note:${running.requestId}`,
				entryKind: "routine-result",
				text: `[Routine "${running.name}" ran beside this chat and posted:]\n${text.slice(0, 8_000)}`,
			});
	});
	await cardsChanged(config.pool, botId);
	if (text) await wakeBot(config.pool, config.runner(), accountId, botId);
	await followUp?.().catch((error: unknown) => console.error(`bot ${botId}: routine chain`, error));
}
