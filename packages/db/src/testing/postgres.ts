// Tests only. A throwaway Postgres database per test file, on the server in BOTS_TEST_DATABASE_URL (an owner login that may
// create databases and roles; compose's postgres service, or the CI service). Each file gets a fresh database,
// migrated as the owner, with a runtime login of its own; `drop` removes both.
import { randomUUID } from "node:crypto";
import pg from "pg";
import { databasePackageDir, deployMigrations, provisionRuntimeLogin } from "../migrate.ts";

export interface TestDatabase {
	/** The owner login on the test database. */
	ownerUrl: string;
	/** A runtime login (member of bots_app) on the test database. */
	runtimeUrl: string;
	drop(): Promise<void>;
}

const DROP_WAIT_MS = 2_000;

/** The server URL, or undefined when tests needing Postgres should skip. */
export const testServerUrl = process.env.BOTS_TEST_DATABASE_URL?.trim() || undefined;

/** Creates a database and a runtime login, and applies the migrations. */
export async function createTestDatabase(): Promise<TestDatabase> {
	if (!testServerUrl) throw new Error("BOTS_TEST_DATABASE_URL is not set");
	const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
	const name = `bots_test_${suffix}`;
	const login = `bots_test_rt_${suffix}`;
	const password = randomUUID();
	const server = new pg.Client({ connectionString: testServerUrl });
	await server.connect();
	try {
		await server.query(`CREATE DATABASE ${name}`);
	} finally {
		await server.end();
	}
	const ownerUrl = withDatabase(testServerUrl, name);
	const runtime = new URL(ownerUrl);
	runtime.username = login;
	runtime.password = password;
	const runtimeUrl = runtime.toString();
	await deployMigrations({ migrationUrl: ownerUrl, packageDir: databasePackageDir({}), env: process.env });
	await provisionRuntimeLogin(ownerUrl, runtimeUrl);
	return {
		ownerUrl,
		runtimeUrl,
		async drop() {
			const admin = new pg.Client({ connectionString: testServerUrl });
			await admin.connect();
			try {
				const until = Date.now() + DROP_WAIT_MS;
				while (Date.now() < until) {
					const open = await admin.query<{ open: number }>(
						"SELECT count(*)::int AS open FROM pg_stat_activity WHERE datname = $1",
						[name],
					);
					if (open.rows[0]!.open === 0) break;
					await new Promise((resolve) => setTimeout(resolve, 25));
				}
				await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
				await admin.query(`DROP ROLE IF EXISTS ${login}`);
			} finally {
				await admin.end();
			}
		},
	};
}

function withDatabase(url: string, database: string): string {
	const parsed = new URL(url);
	parsed.pathname = `/${database}`;
	return parsed.toString();
}
