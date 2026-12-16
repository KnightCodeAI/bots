import { createHash, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import pg from "pg";
import { databasePackageDir, deployMigrations, provisionRuntimeLogin } from "../migrate.ts";
import { RUNTIME_ROLE } from "../roles.ts";

export interface TestDatabase {
	ownerUrl: string;
	runtimeUrl: string;
	drop(): Promise<void>;
}

export interface TestDatabaseOptions {
	variant?: string;
	prepare?: (ownerUrl: string) => Promise<void>;
}

const DROP_WAIT_MS = 2_000;
const VARIANT_PATTERN = /^[a-z0-9_]{1,36}$/;

let cachedMigrationHash: string | undefined;

export const testServerUrl = process.env.BOTS_TEST_DATABASE_URL?.trim() || undefined;

function migrationHash(packageDir: string): string {
	if (cachedMigrationHash) return cachedMigrationHash;
	const root = join(packageDir, "prisma", "migrations");
	const files: string[] = [];
	const walk = (directory: string) => {
		for (const entry of readdirSync(directory, { withFileTypes: true })) {
			const full = join(directory, entry.name);
			if (entry.isDirectory()) walk(full);
			else if (entry.isFile()) files.push(full);
		}
	};
	walk(root);
	files.sort();
	const hash = createHash("sha256");
	for (const file of files) {
		hash.update(relative(root, file).replaceAll("\\", "/")).update("\0").update(readFileSync(file));
	}
	cachedMigrationHash = hash.digest("hex").slice(0, 12);
	return cachedMigrationHash;
}

async function waitForIdle(client: pg.Client, database: string): Promise<void> {
	const until = Date.now() + DROP_WAIT_MS;
	while (Date.now() < until) {
		const open = await client.query<{ open: number }>(
			"SELECT count(*)::int AS open FROM pg_stat_activity WHERE datname = $1",
			[database],
		);
		if (open.rows[0]!.open === 0) return;
		await new Promise((resolve) => setTimeout(resolve, 25));
	}
}

export async function createTestDatabase(options: TestDatabaseOptions = {}): Promise<TestDatabase> {
	if (!testServerUrl) throw new Error("BOTS_TEST_DATABASE_URL is not set");
	if (options.prepare && !options.variant) throw new Error("createTestDatabase requires a variant when prepare is set");
	if (options.variant && !VARIANT_PATTERN.test(options.variant))
		throw new Error(`Invalid test database variant: ${options.variant}`);
	const packageDir = databasePackageDir({});
	const hash = migrationHash(packageDir);
	const template = options.variant ? `bots_test_tpl_${options.variant}_${hash}` : `bots_test_tpl_${hash}`;
	const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
	const name = `bots_test_${suffix}`;
	const login = `bots_test_rt_${suffix}`;
	const password = randomUUID();
	const server = new pg.Client({ connectionString: testServerUrl });
	await server.connect();
	try {
		await server.query("SELECT pg_advisory_lock(hashtext($1))", [template]);
		try {
			const ready = await server.query<{ ok: boolean }>(
				"SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = $1) AND EXISTS(SELECT 1 FROM pg_roles WHERE rolname = $2) AS ok",
				[template, RUNTIME_ROLE],
			);
			if (!ready.rows[0]?.ok) {
				await server.query(`DROP DATABASE IF EXISTS ${template} WITH (FORCE)`);
				const staging = `bots_test_tpl_build_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
				await server.query(`CREATE DATABASE ${staging}`);
				try {
					const stagingUrl = withDatabase(testServerUrl, staging);
					await deployMigrations({ migrationUrl: stagingUrl, packageDir, env: process.env });
					if (options.prepare) await options.prepare(stagingUrl);
					await waitForIdle(server, staging);
					await server.query(`ALTER DATABASE ${staging} RENAME TO ${template}`);
				} catch (error) {
					await server.query(`DROP DATABASE IF EXISTS ${staging} WITH (FORCE)`).catch(() => undefined);
					throw error;
				}
			}
			await waitForIdle(server, template);
			await server.query(`CREATE DATABASE ${name} TEMPLATE ${template}`);
			await server.query(`GRANT CONNECT ON DATABASE ${name} TO ${RUNTIME_ROLE}`);
		} finally {
			await server.query("SELECT pg_advisory_unlock(hashtext($1))", [template]).catch(() => undefined);
		}
	} finally {
		await server.end();
	}
	const ownerUrl = withDatabase(testServerUrl, name);
	const runtime = new URL(ownerUrl);
	runtime.username = login;
	runtime.password = password;
	const runtimeUrl = runtime.toString();
	await provisionRuntimeLogin(ownerUrl, runtimeUrl);
	return {
		ownerUrl,
		runtimeUrl,
		async drop() {
			const admin = new pg.Client({ connectionString: testServerUrl });
			await admin.connect();
			try {
				await waitForIdle(admin, name);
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
