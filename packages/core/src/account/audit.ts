import type { SecurityEvent } from "@heygofer/protocol";
import type { Sql } from "@heygofer/ports";

const KEEP = 2_000;

export async function recordSecurityEvent(
	sql: Sql,
	accountId: string,
	event: { kind: SecurityEvent["kind"]; text: string; botId?: string },
): Promise<void> {
	await sql.query("INSERT INTO security_events (account_id, at, kind, text, bot_id) VALUES ($1, $2, $3, $4, $5)", [
		accountId,
		Date.now(),
		event.kind,
		event.text.slice(0, 300),
		event.botId ?? null,
	]);
	await sql.query(
		"DELETE FROM security_events WHERE account_id = $1 AND id <= (SELECT MAX(id) FROM security_events WHERE account_id = $1) - $2",
		[accountId, KEEP],
	);
}

export async function listSecurityEvents(sql: Sql, limit = 200): Promise<SecurityEvent[]> {
	const { rows } = await sql.query<{
		id: string;
		at: string;
		kind: SecurityEvent["kind"];
		text: string;
		bot_id: string | null;
	}>("SELECT id, at, kind, text, bot_id FROM security_events ORDER BY id DESC LIMIT $1", [
		Math.min(Math.max(1, Math.floor(limit)), 500),
	]);
	return rows.map((row) => ({
		id: String(row.id),
		at: Number(row.at),
		kind: row.kind,
		text: row.text,
		...(row.bot_id ? { botId: row.bot_id } : {}),
	}));
}
