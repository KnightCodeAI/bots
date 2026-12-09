// A usage cap held some of a bot's work: its chat gets the note (once per cap and period), and open chats hear of it
// when the caller's transaction commits (the signal is sent in it).
import { capNotice } from "@bots/core/billing";
import { publish, topics } from "@bots/db";
import type { CapState } from "@bots/protocol";
import type { Sql } from "@bots/ports";

/** Writes the cap's note in the bot's chat and signals it; true when the note is new this period. */
export async function noteCap(
	sql: Sql,
	accountId: string,
	botId: string,
	cap: CapState,
	what: string,
): Promise<boolean> {
	if (!(await capNotice(sql, accountId, botId, cap, what))) return false;
	await publish(sql as never, { topic: topics.botCards(botId) });
	return true;
}
