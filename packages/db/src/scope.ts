import type pg from "pg";

export type ScopedClient = Pick<pg.PoolClient, "query">;

export function inAccount<T>(pool: pg.Pool, accountId: string, work: (client: ScopedClient) => Promise<T>): Promise<T> {
	if (accountId === "") throw new Error("inAccount needs an account id");
	return inTransaction(pool, [["app.account_id", accountId]], work);
}

export function asSystem<T>(pool: pg.Pool, label: string, work: (client: ScopedClient) => Promise<T>): Promise<T> {
	if (label.trim() === "") throw new Error("asSystem needs a label");
	console.info(`system scope: ${label}`);
	return inTransaction(pool, [["app.system", "on"]], work);
}

async function inTransaction<T>(
	pool: pg.Pool,
	settings: [string, string][],
	work: (client: ScopedClient) => Promise<T>,
): Promise<T> {
	const client = await pool.connect();
	let broken: Error | undefined;
	try {
		await client.query("BEGIN");
		// set_config(..., true) is SET LOCAL with a bound value: it ends with the transaction.
		for (const [name, value] of settings) await client.query("SELECT set_config($1, $2, true)", [name, value]);
		const result = await work(client);
		await client.query("COMMIT");
		return result;
	} catch (error) {
		try {
			await client.query("ROLLBACK");
		} catch (rollbackError) {
			broken = rollbackError instanceof Error ? rollbackError : new Error(String(rollbackError));
		}
		throw error;
	} finally {
		client.release(broken);
	}
}
