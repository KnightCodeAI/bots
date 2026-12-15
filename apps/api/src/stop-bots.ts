import { type BotRunner, wakeRun } from "@heygofer/adapters";
import { inAccount, LeaseHeldError, topics, withLease } from "@heygofer/db";
import type pg from "pg";

const DEADLINE_MS = 60_000;

export async function stopAccountBots(pool: pg.Pool, runner: BotRunner, accountId: string): Promise<void> {
	const { rows } = await inAccount(pool, accountId, (db) => db.query<{ id: string }>("SELECT id FROM bots WHERE account_id = $1", [accountId]));
	const deadline = Date.now() + DEADLINE_MS;
	const free = (id: string) =>
		withLease(pool, topics.bot(id), { ttlMs: 5_000 }, async () => true).catch((error: unknown) => {
			if (error instanceof LeaseHeldError) return false;
			throw error;
		});
	await Promise.all(
		rows.map(async ({ id }) => {
			if (await free(id)) return;
			await wakeRun(pool, runner, accountId, id, { kind: "stop", requestId: crypto.randomUUID() }).catch(() => undefined);
			while (!(await free(id))) {
				if (Date.now() > deadline) throw new Error(`bot ${id} is still running; deletion stopped`);
				await new Promise((resolve) => setTimeout(resolve, 250));
			}
		}),
	);
}
