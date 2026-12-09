// The integration provider's catalog, stored for every account in `global_docs` and refreshed when it is stale.
import type { CatalogEntry } from "@bots/protocol";
import type { Database, IntegrationProvider, Sql } from "@bots/ports";
import type { ConnectorsConfig } from "./account.ts";

export const CATALOG_CACHE = "integration-catalog";
/** The provider's whole catalog is refreshed this often; a stale copy answers meanwhile. */
const CATALOG_TTL_MS = 10 * 60_000;

/**
 * The provider's apps from the stored copy; a copy older than ten minutes is refreshed (behind the caller when one
 * exists, since every bot asks for its apps while opening). The catalog works without them when the provider is down.
 */
export async function integrationEntries(config: ConnectorsConfig): Promise<CatalogEntry[]> {
	const provider = config.integration;
	if (!provider) return [];
	const cached = await config.database.system("integration catalog: read", (sql) =>
		readGlobal<{ at: number; entries: CatalogEntry[] }>(sql, CATALOG_CACHE),
	);
	if (cached && Date.now() - cached.at < CATALOG_TTL_MS) return cached.entries;
	const fetched = refreshCatalog(config.database, provider);
	if (!cached) return fetched;
	void fetched.catch(() => undefined);
	return cached.entries;
}

/** One provider catalog refresh at a time per process; a failure leaves the stored copy as it was. */
const refreshing = new WeakMap<IntegrationProvider, Promise<CatalogEntry[]>>();

function refreshCatalog(database: Database, provider: IntegrationProvider): Promise<CatalogEntry[]> {
	const running = refreshing.get(provider);
	if (running) return running;
	const fetch = provider
		.catalog()
		.then(async (entries) => {
			await database
				.system("integration catalog: store", (sql) => writeGlobal(sql, CATALOG_CACHE, { at: Date.now(), entries }))
				.catch((error: unknown) => console.error("integration catalog store", error));
			return entries;
		})
		.catch((error: unknown) => {
			console.error("integration catalog", error);
			return [] as CatalogEntry[];
		})
		.finally(() => refreshing.delete(provider));
	refreshing.set(provider, fetch);
	return fetch;
}

/** A document shared by every account (the provider's catalog), in `global_docs`; read and written in the system scope. */
export async function readGlobal<T>(sql: Sql, key: string): Promise<T | undefined> {
	const { rows } = await sql.query<{ value: T }>("SELECT value FROM global_docs WHERE key = $1", [key]);
	return rows[0]?.value;
}

async function writeGlobal<T>(sql: Sql, key: string, value: T): Promise<void> {
	await sql.query(
		"INSERT INTO global_docs (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
		[key, JSON.stringify(value)],
	);
}
