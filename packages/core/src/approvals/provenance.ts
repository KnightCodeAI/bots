import type { Sql } from "@heygofer/ports";

export type OutsideSource = "email" | "webhook" | "channel" | "web" | "bot";

export async function markOutside(
	sql: Sql,
	accountId: string,
	botId: string,
	runId: string,
	source: OutsideSource,
): Promise<void> {
	await sql.query(
		"INSERT INTO provenance (account_id, bot_id, run_id, source, marked_at) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING",
		[accountId, botId, runId, source, Date.now()],
	);
}

export async function isOutside(sql: Sql, botId: string, runId: string): Promise<boolean> {
	const { rows } = await sql.query("SELECT 1 FROM provenance WHERE bot_id = $1 AND run_id = $2", [botId, runId]);
	return rows.length > 0;
}

export async function inherit(
	sql: Sql,
	accountId: string,
	botId: string,
	parentRunId: string,
	childRunId: string,
): Promise<void> {
	const { rows } = await sql.query<{ source: OutsideSource }>(
		"SELECT source FROM provenance WHERE bot_id = $1 AND run_id = $2",
		[botId, parentRunId],
	);
	if (rows[0]) await markOutside(sql, accountId, botId, childRunId, rows[0].source);
}

export async function clearOutside(sql: Sql, botId: string, runIds: readonly string[]): Promise<void> {
	if (runIds.length === 0) return;
	const placeholders = runIds.map((_, index) => `$${index + 2}`).join(", ");
	await sql.query(`DELETE FROM provenance WHERE bot_id = $1 AND run_id IN (${placeholders})`, [botId, ...runIds]);
}
