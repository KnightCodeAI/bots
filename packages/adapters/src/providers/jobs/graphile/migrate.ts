import { runMigrations } from "graphile-worker";
import pg from "pg";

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
