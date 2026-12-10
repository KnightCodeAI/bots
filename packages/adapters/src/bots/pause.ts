import { setBotFlags } from "@bots/core/bots";
import { addHostEntry } from "@bots/core/threads";
import { appendAccountEvent } from "@bots/db";
import type { Bot } from "@bots/protocol";
import type { Database } from "@bots/ports";
import type pg from "pg";
import type { BotRunner } from "../runs/runner.ts";
import { wakeBot, wakeRun } from "../runs/wake.ts";

export async function setPaused(
	pool: pg.Pool,
	database: Database,
	runner: BotRunner,
	accountId: string,
	botId: string,
	paused: boolean,
): Promise<Bot> {
	const bot = await database.account(accountId, async (sql) => {
		const next = await setBotFlags(sql, accountId, botId, { paused });
		await addHostEntry(sql, accountId, botId, {
			kind: "event",
			id: `paused-${botId}`,
			text: paused ? `You paused ${next.name}. Nothing new starts until you resume it.` : `You resumed ${next.name}.`,
			createdAt: Date.now(),
		});
		return next;
	});
	if (paused) await wakeRun(pool, runner, accountId, botId, { kind: "stop", requestId: crypto.randomUUID() });
	else await wakeBot(pool, runner, accountId, botId);
	await appendAccountEvent(pool, accountId, { kind: "bot", bot });
	return bot;
}
