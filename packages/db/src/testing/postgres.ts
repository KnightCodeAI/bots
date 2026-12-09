import { randomUUID } from "node:crypto";
import pg from "pg";
import { databasePackageDir, deployMigrations, provisionRuntimeLogin } from "../migrate.ts";

export interface TestDatabase {
	ownerUrl: string;
	runtimeUrl: string;
	drop(): Promise<void>;
}

export const testServerUrl = process.env.BOTS_TEST_DATABASE_URL?.trim() || undefined;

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
