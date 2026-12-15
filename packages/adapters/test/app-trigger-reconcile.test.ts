import type { ConnectorsConfig } from "@heygofer/core/connectors";
import { scopedDatabase } from "@heygofer/db";
import { createTestDatabase, type TestDatabase, testServerUrl } from "@heygofer/db/testing";
import type { Database, IntegrationProvider, IntegrationTriggerInstance, Sql, SqlValue } from "@heygofer/ports";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const ACCOUNT = "acct_racer";
const EVENT = "GMAIL_NEW_GMAIL_MESSAGE";

describe.skipIf(!testServerUrl)("app trigger reconciles across processes", () => {
	let database: TestDatabase;
	const pools: pg.Pool[] = [];

	beforeAll(async () => {
		database = await createTestDatabase();
	}, 120_000);

	afterAll(async () => {
		await Promise.all(pools.map((pool) => pool.end()));
		await database?.drop();
	});

	it("waits for another process's reconcile of the account, so its stale pass cannot re-register a removed event", async () => {
		let wanted = [`${ACCOUNT}:gmail:${EVENT}`];
		const instances = new Map<string, IntegrationTriggerInstance>([
			["ti_1", { id: "ti_1", slug: EVENT, connectedAccountId: "ca_1", disabled: false }],
		]);
		let holdNext = true;
		let release = () => {};
		let held = false;
		const provider = {
			async triggerInstances() {
				if (holdNext) {
					holdNext = false;
					held = true;
					await new Promise<void>((resolve) => (release = resolve));
				}
				return [...instances.values()];
			},
			async upsertTrigger(slug: string, input: { connectedAccountId: string }) {
				instances.set(`ti_${instances.size + 2}`, {
					id: `ti_${instances.size + 2}`,
					slug,
					connectedAccountId: input.connectedAccountId,
					disabled: false,
				});
				return "ok";
			},
			async deleteTrigger(id: string) {
				return instances.delete(id);
			},
		} as unknown as IntegrationProvider;
		const accountSql = (real: Sql): Sql => ({
			async query<T extends object>(text: string, params?: readonly SqlValue[]) {
				if (text.includes("pg_advisory")) return real.query<T>(text, params);
				if (text.includes("routine_triggers"))
					return { rows: wanted.map((route_key) => ({ route_key })) as T[], rowCount: wanted.length };
				return { rows: [{ connected_account_id: "ca_1", app_id: "gmail" }] as T[], rowCount: 1 };
			},
		});
		const processConfig = (): ConnectorsConfig => {
			const pool = new pg.Pool({ connectionString: database.runtimeUrl, max: 4 });
			pools.push(pool);
			const real = scopedDatabase(pool);
			const db: Database = {
				system: (label, work) => real.system(label, work),
				account: (_id, work) => real.system("account", (sql) => work(accountSql(sql))),
			};
			return { database: db, integration: provider } as unknown as ConnectorsConfig;
		};
		const connected = async () => ({ gmail: { status: "connected" as const, connectedAt: 0 } });
		const apiProcess = (await import("@heygofer/core/connectors")).syncAccountAppTriggers;
		vi.resetModules();
		const workerProcess = (await import("@heygofer/core/connectors")).syncAccountAppTriggers;
		expect(workerProcess).not.toBe(apiProcess);

		const stale = apiProcess(processConfig(), ACCOUNT, connected);
		await expect.poll(() => held).toBe(true);
		wanted = [];
		let freshDone = false;
		const fresh = workerProcess(processConfig(), ACCOUNT, connected).finally(() => (freshDone = true));
		const waitingOnLock = async () => {
			const admin = new pg.Client({ connectionString: database.ownerUrl });
			await admin.connect();
			try {
				const { rows } = await admin.query<{ n: number }>(
					"SELECT count(*)::int AS n FROM pg_locks WHERE locktype = 'advisory' AND NOT granted AND database = (SELECT oid FROM pg_database WHERE datname = current_database())",
				);
				return rows[0]!.n;
			} finally {
				await admin.end();
			}
		};
		await expect.poll(async () => freshDone || (await waitingOnLock()) > 0).toBe(true);
		release();
		expect(await stale).toBe(true);
		expect(await fresh).toBe(true);
		expect([...instances.values()]).toEqual([]);
	}, 60_000);
});
