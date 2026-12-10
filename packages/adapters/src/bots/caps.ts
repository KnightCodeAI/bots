import { capNotice } from "@bots/core/billing";
import { publish, topics } from "@bots/db";
import type { CapState } from "@bots/protocol";
import type { Sql } from "@bots/ports";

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
