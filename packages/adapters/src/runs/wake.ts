import { BACKGROUND_CONTEXT } from "@knightcode/chord/context";
import type { Grant } from "@bots/protocol";
import { type AgentChange, InboxDoc, type InputEntry, type UserInput } from "@knightcode/durable";
import { type Fanout, inAccount, publish, topics } from "@bots/db";
import { isPaused } from "@bots/core/bots";
import { addHostEntry, type RoutineRunShown } from "@bots/core/threads";
import type { Sql } from "@bots/ports";
import type pg from "pg";
import type { BotRunner, RunningBot } from "./runner.ts";

const context = BACKGROUND_CONTEXT;

export type BotInput =
	| {
			kind?: "input";
			requestId: string;
			content: UserInput;
			whenBusy?: "steer" | "followUp";
			afterCard?: boolean;
			grant?: Grant;
			recall?: string;
			entry?: InputEntry;
	  }
	| { kind: "stop"; requestId: string }
	| { kind: "configure"; requestId: string; change: Pick<AgentChange, "model" | "thinkingLevel"> }
	| { kind: "clear"; requestId: string }
	| { kind: "retry"; requestId: string }
	| { kind: "note"; requestId: string; entryKind: string; text: string }
	| { kind: "observe"; requestId: string; prompt: string }
	| { kind: "handover"; requestId: string; submission: string; note: string }
	| {
			kind: "alongside";
			requestId: string;
			routineId: string;
			name: string;
			prompt: string;
			grant?: Grant;
			shown?: RoutineRunShown;
	  };

export const RECALL_TEXT_MAX = 2000;

export async function wakeRun(
	pool: pg.Pool,
	runner: BotRunner,
	accountId: string,
	botId: string,
	input: BotInput,
): Promise<void> {
	await inAccount(pool, accountId, (db) => queueInput(db, accountId, botId, input));
	await wakeBot(pool, runner, accountId, botId);
}

export async function queueInput(
	sql: Pick<Sql, "query">,
	accountId: string,
	botId: string,
	input: BotInput,
): Promise<void> {
	await sql.query(
		"INSERT INTO bot_inputs (id, account_id, bot_id, input) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING",
		[input.requestId, accountId, botId, JSON.stringify(input)],
	);
}

export async function wakeBot(pool: pg.Pool, runner: BotRunner, accountId: string, botId: string): Promise<void> {
	await runner.wake(botId, accountId, (bot) => takeInputs(pool, bot, runner.inputHooks));
}

export interface InputHooks {
	beforeSubmit?(bot: RunningBot, input: Extract<BotInput, { content: unknown }>): Promise<void>;
	onAdmitted?(bot: RunningBot, input: BotInput, submissionId: string): Promise<void>;
	observe?(bot: RunningBot, input: Extract<BotInput, { kind: "observe" }>): Promise<void>;
	alongside?(bot: RunningBot, input: Extract<BotInput, { kind: "alongside" }>): Promise<void>;
}

export async function takeInputs(pool: pg.Pool, bot: RunningBot, hooks?: InputHooks): Promise<number> {
	const { rows } = await inAccount(pool, bot.accountId, (db) =>
		db.query<{ id: string; input: string }>(
			"SELECT id, input FROM bot_inputs WHERE bot_id = $1 ORDER BY created_at, id",
			[bot.botId],
		),
	);
	const root = await bot.harness.root(context);
	const paused = await inAccount(pool, bot.accountId, (db) => isPaused(db as Sql, bot.accountId, bot.botId));
	let taken = 0;
	for (const row of rows) {
		const input = JSON.parse(row.input) as BotInput;
		if (paused && input.kind !== "stop" && input.kind !== "configure" && input.kind !== "clear") continue;
		taken++;
		if (input.kind === "stop") await root.abort(context);
		else if (input.kind === "configure") await root.configure(input.change, context);
		else if (input.kind === "clear") await root.reset(undefined, context);
		else if (input.kind === "retry") await root.submit({ type: "continue", requestId: input.requestId }, context);
		else if (input.kind === "note")
			await root.submit(
				{
					type: "write",
					requestId: input.requestId,
					entry: { kind: input.entryKind, model: [{ role: "user", content: input.text, timestamp: Date.now() }] },
				},
				context,
			);
		else if (input.kind === "observe") await hooks?.observe?.(bot, input);
		else if (input.kind === "alongside") await hooks?.alongside?.(bot, input);
		else if (input.kind === "handover") {
			const steered = await root.commit(async (tx) => {
				const item = (await tx.doc(InboxDoc, root.id)).items.find(
					(candidate) => String(candidate.id) === input.submission && candidate.mode === "followUp",
				);
				if (item) (item as { mode: string }).mode = "steer";
				return item !== undefined;
			}, context);
			if (steered) {
				await inAccount(pool, bot.accountId, (db) =>
					addHostEntry(db as Sql, bot.accountId, bot.botId, {
						kind: "event",
						id: `event-${input.requestId}`,
						text: input.note,
						createdAt: Date.now(),
					}),
				);
				await publish(pool, { topic: topics.botCards(bot.botId) });
			}
		} else {
			await hooks?.beforeSubmit?.(bot, input);
			const submission = await root.submit(
				{
					type: "input",
					content: input.content,
					requestId: input.requestId,
					whenBusy: input.whenBusy ?? "steer",
					...(input.entry ? { entry: input.entry } : {}),
				},
				context,
			);
			await hooks?.onAdmitted?.(bot, input, String(submission.id));
		}
		await inAccount(pool, bot.accountId, (db) => db.query("DELETE FROM bot_inputs WHERE id = $1", [row.id]));
	}
	return taken;
}

export function inputHooks(pool: pg.Pool, fanout: Pick<Fanout, "subscribe">, hooks?: InputHooks) {
	const listening = new Map<string, () => void>();
	return {
		async onOpen(bot: RunningBot): Promise<void> {
			let taking = Promise.resolve();
			const take = () => {
				taking = taking
					.then(() => takeInputs(pool, bot, hooks))
					.then(() => bot.harness.resume())
					.catch((error: unknown) => console.error(`bot ${bot.botId}: taking new work failed`, error));
				return taking;
			};
			listening.get(bot.botId)?.();
			listening.set(
				bot.botId,
				fanout.subscribe(topics.botWork(bot.botId), () => void take()),
			);
			await take();
		},
		onClose(bot: RunningBot): void {
			listening.get(bot.botId)?.();
			listening.delete(bot.botId);
		},
	};
}
