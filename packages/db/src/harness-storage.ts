import { PostgresStorage, type PostgresDatabase, type PostgresExecutor } from "@knightcode/durable/storage/postgres";
import type pg from "pg";
import { assertLeaseHeld, type HeldLease } from "./leases.ts";

export const botStorageKey = (botId: string) => `bot:${botId}`;

export interface HarnessStorageOptions {
	pool: pg.Pool;
	accountId: string;
	botId: string;
	lease?: Pick<HeldLease, "key" | "fence">;
}

export async function openHarnessStorage(options: HarnessStorageOptions): Promise<PostgresStorage> {
	const storageKey = botStorageKey(options.botId);
	const unfenced = accountDatabase(options.pool, options.accountId);
	await unfenced.query(
		"INSERT INTO durable_storages (storage_key, account_id) VALUES ($1, $2) ON CONFLICT (storage_key) DO NOTHING",
		[storageKey, options.accountId],
	);
	await unfenced.query(
		"INSERT INTO durable_metadata (storage_key, next_id, next_seq) VALUES ($1, '2', 1) ON CONFLICT (storage_key) DO NOTHING",
		[storageKey],
	);
	return PostgresStorage.open(accountDatabase(options.pool, options.accountId, options.lease), { storageKey });
}

export function accountDatabase(
	pool: pg.Pool,
	accountId: string,
	lease?: Pick<HeldLease, "key" | "fence">,
): PostgresDatabase {
	const transaction = async <T>(callback: (executor: PostgresExecutor) => Promise<T>, write: boolean): Promise<T> => {
		const client = await pool.connect();
		let broken: Error | undefined;
		try {
			await client.query("BEGIN");
			await client.query("SELECT set_config('app.account_id', $1, true)", [accountId]);
			if (write && lease) await assertLeaseHeld(client, lease);
			const result = await callback({
				query: async (sql, params) => (await client.query(sql, params as unknown[])).rows,
			});
			await client.query("COMMIT");
			return result;
		} catch (error) {
			try {
				await client.query("ROLLBACK");
			} catch (rollbackError) {
				broken = rollbackError instanceof Error ? rollbackError : new Error(String(rollbackError));
				throw new AggregateError([error, rollbackError], "Rollback failed");
			}
			throw error;
		} finally {
			client.release(broken);
		}
	};
	return {
		query: (sql, params) => transaction((executor) => executor.query(sql, params), false),
		transaction: (callback) => transaction(callback, true),
		close: async () => undefined,
	};
}
