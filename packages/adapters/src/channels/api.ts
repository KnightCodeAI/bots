import { apiTaskHeard } from "@heygofer/core/api";
import type { ChannelSender } from "@heygofer/core/channels";
import type { Database } from "@heygofer/ports";

export function apiSender(database: Database): ChannelSender {
	return {
		send: async (link, message) => {
			await database.account(link.accountId, (sql) => apiTaskHeard(sql, link.externalChat, message));
			return { ok: true };
		},
	};
}
