// App events routines listen for, registered with the integration provider on the app's latest connection.
import { isDeleted } from "../auth/accounts.ts";
import type { Sql } from "@bots/ports";
import type { Connection, ConnectorsConfig } from "./account.ts";

/** The app-event reconcile running for each account in this process. */
const syncing = new Map<string, { again: boolean; done: Promise<boolean> }>();

/**
 * Makes the provider's trigger instances for this account match the app-event routing rows. When anything failed,
 * `retryAppTriggers` (the worker's job) tries again. One reconcile at a time per account in this process: a change
 * during a reconcile is picked up by one more pass.
 */
export function syncAccountAppTriggers(
	config: ConnectorsConfig,
	accountId: string,
	connections: () => Promise<Record<string, Connection>>,
): Promise<boolean> {
	const running = syncing.get(accountId);
	if (running) {
		running.again = true;
		return running.done;
	}
	const entry: { again: boolean; done: Promise<boolean> } = { again: false, done: Promise.resolve(true) };
	entry.done = (async () => {
		try {
			let ok: boolean;
			do {
				entry.again = false;
				ok = await reconcileAppTriggers(config, accountId, connections).catch(
					(error: unknown) => (console.error("app triggers", error), false),
				);
			} while (entry.again);
			if (!ok) await config.retryAppTriggers?.(accountId);
			return ok;
		} finally {
			syncing.delete(accountId);
		}
	})();
	syncing.set(accountId, entry);
	return entry.done;
}

async function reconcileAppTriggers(
	config: ConnectorsConfig,
	accountId: string,
	connections: () => Promise<Record<string, Connection>>,
): Promise<boolean> {
	const provider = config.integration;
	// A deleted account registers nothing: its deletion removes what it had, and routing rows may outlive that briefly.
	if (!provider || (await config.database.system("app triggers: deleted?", (sql) => isDeleted(sql, accountId))))
		return true;
	// Wanted: every event some routine of the account listens for, as "<app>:<SLUG>".
	const prefix = `${accountId}:`;
	const { wanted, held } = await config.database.account(accountId, async (sql) => {
		const { rows } = await sql.query<{ route_key: string }>(
			"SELECT DISTINCT route_key FROM routine_triggers WHERE kind = 'composio'",
		);
		return {
			wanted: new Set(
				rows.flatMap((row) =>
					row.route_key.startsWith(prefix) && row.route_key.slice(prefix.length).includes(":")
						? [row.route_key.slice(prefix.length)]
						: [],
				),
			),
			// Each connected app's latest connection is the only one that may hold its events.
			held: await latestIntegrationAccounts(sql),
		};
	});
	// Nothing wanted and nothing connected through the provider: no instance can exist, so it is not asked.
	if (wanted.size === 0 && held.length === 0) return true;
	const connected = await connections();
	const accounts = held.filter((row) => connected[row.app_id]?.status === "connected");
	const appOf = new Map(accounts.map((row) => [row.connected_account_id, row.app_id.toLowerCase()]));
	let ok = true;
	const have = new Set<string>();
	for (const instance of await provider.triggerInstances(accountId)) {
		const app = appOf.get(instance.connectedAccountId);
		const key = `${app}:${instance.slug.toUpperCase()}`;
		if (app && wanted.has(key) && !have.has(key)) {
			// One the provider turned off is registered again below, since it is still wanted.
			if (!instance.disabled) have.add(key);
		} else if (!(await provider.deleteTrigger(instance.id).catch(() => false))) ok = false;
	}
	for (const row of accounts)
		for (const key of wanted) {
			const app = row.app_id.toLowerCase();
			if (!key.startsWith(`${app}:`) || have.has(key)) continue;
			await provider
				.upsertTrigger(key.slice(app.length + 1), {
					connectedAccountId: row.connected_account_id,
					userId: accountId,
				})
				.catch((error: unknown) => {
					console.error("app trigger", key, error);
					ok = false;
				});
		}
	return ok;
}

/** Each app's newest provider connection. Runs in the account's scope. */
export async function latestIntegrationAccounts(sql: Sql): Promise<{ connected_account_id: string; app_id: string }[]> {
	const { rows } = await sql.query<{ connected_account_id: string; app_id: string }>(
		"SELECT DISTINCT ON (app_id) connected_account_id, app_id FROM integration_accounts WHERE NOT extra ORDER BY app_id, seq DESC",
	);
	return rows;
}
