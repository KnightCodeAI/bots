import type { Database } from "@heygofer/ports";

export async function sharedTeam(deps: { database: Database }, token: string): Promise<unknown> {
	const { rows } = await deps.database.system("team link: read", (sql) =>
		sql.query<{ team: unknown }>("SELECT team FROM shared_teams WHERE token = $1", [token]),
	);
	return rows[0]?.team;
}
