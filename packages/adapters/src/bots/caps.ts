import { capNotice } from "@heygofer/core/billing";
import { publish, topics } from "@heygofer/db";
import type { CapState } from "@heygofer/protocol";
import type { Sql } from "@heygofer/ports";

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
