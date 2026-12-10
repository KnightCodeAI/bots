import { apiTaskHeard } from "@bots/core/api";
import type { ChannelSender } from "@bots/core/channels";
import type { Database } from "@bots/ports";

export function apiSender(database: Database): ChannelSender {
	return {
		send: async (link, message) => {
			await database.account(link.accountId, (sql) => apiTaskHeard(sql, link.externalChat, message));
			return { ok: true };
		},
	};
}
