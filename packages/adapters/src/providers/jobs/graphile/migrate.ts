import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runMigrations } from "graphile-worker";
import pg from "pg";

const require = createRequire(import.meta.url);

let cachedTemplateVariant: string | undefined;

function graphileWorkerVersion(): string {
	let dir = dirname(require.resolve("graphile-worker"));
	for (;;) {
		const manifest = join(dir, "package.json");
		if (existsSync(manifest)) return (JSON.parse(readFileSync(manifest, "utf8")) as { version: string }).version;
		const parent = dirname(dir);
		if (parent === dir) return "unknown";
		dir = parent;
	}
}

export function jobQueueTemplateVariant(): string {
	cachedTemplateVariant ??= `jobs_${createHash("sha256")
		.update(readFileSync(fileURLToPath(import.meta.url)))
		.update("\0")
		.update(graphileWorkerVersion())
		.digest("hex")
		.slice(0, 8)}`;
	return cachedTemplateVariant;
}

export async function migrateJobQueue(migrationUrl: string, runtimeRole: string): Promise<void> {
	await runMigrations({ connectionString: migrationUrl });
	const owner = new pg.Client({ connectionString: migrationUrl, application_name: "bots-migrate" });
	await owner.connect();
	try {
		const role = await owner.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [runtimeRole]);
		if (!role.rowCount) return;
		await owner.query(`
			GRANT USAGE ON SCHEMA graphile_worker TO ${runtimeRole};
			GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA graphile_worker TO ${runtimeRole};
			GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA graphile_worker TO ${runtimeRole};
			GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA graphile_worker TO ${runtimeRole};
		`);
		const tables = await owner.query<{ name: string }>(
			`SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
			 WHERE n.nspname = 'graphile_worker' AND c.relkind = 'r' AND c.relrowsecurity`,
		);
		for (const { name } of tables.rows) {
			const table = `graphile_worker.${(await owner.query<{ q: string }>("SELECT quote_ident($1) AS q", [name])).rows[0]!.q}`;
			await owner.query(`DROP POLICY IF EXISTS runtime_all ON ${table}`);
			await owner.query(`CREATE POLICY runtime_all ON ${table} TO ${runtimeRole} USING (true) WITH CHECK (true)`);
		}
	} finally {
		await owner.end();
	}
}
