import { meta, setMeta } from "../bots/bots.ts";
import type { Sql } from "@heygofer/ports";
import type { InboundMessage } from "./contract.ts";

export const BOT_TURNS_MAX = 10;
const BOT_TURNS_QUIET_MS = 60 * 60_000;

export async function botTurn(
	sql: Sql,
	accountId: string,
	botId: string,
	inbound: InboundMessage,
	now = Date.now(),
): Promise<"answer" | "stop" | "stopped"> {
	const key = `bot_turns:${inbound.channel}:${inbound.externalChat}`;
	await sql.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`${botId}:${key}`]);
	const saved = await meta(sql, botId, key);
	if (!inbound.fromBot) {
		if (saved) await setMeta(sql, accountId, botId, key, "");
		return "answer";
	}
	const before = saved ? (JSON.parse(saved) as { count: number; at: number; last?: string }) : undefined;
	if (before && inbound.messageId && before.last === inbound.messageId)
		return before.count <= BOT_TURNS_MAX ? "answer" : "stopped";
	const count = before && now - before.at < BOT_TURNS_QUIET_MS ? before.count + 1 : 1;
	await setMeta(sql, accountId, botId, key, JSON.stringify({ count, at: now, last: inbound.messageId }));
	return count <= BOT_TURNS_MAX ? "answer" : count === BOT_TURNS_MAX + 1 ? "stop" : "stopped";
}
