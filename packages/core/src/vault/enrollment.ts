import type { Sql } from "@heygofer/ports";
import { randomToken, sha256 } from "../auth/util.ts";

const ENROLLMENT_TTL_MS = 10 * 60 * 1000;

export async function beginEnrollment(
	sql: Sql,
	accountId: string,
	provider: string,
): Promise<{ token: string; expiresAt: number }> {
	const token = randomToken(32);
	const expiresAt = Date.now() + ENROLLMENT_TTL_MS;
	await sql.query("DELETE FROM enrollments WHERE expires_at <= $1", [Date.now()]);
	await sql.query("INSERT INTO enrollments (token_hash, account_id, provider, expires_at) VALUES ($1, $2, $3, $4)", [
		await sha256(token),
		accountId,
		provider,
		expiresAt,
	]);
	return { token, expiresAt };
}

export async function spendEnrollment(sql: Sql, token: string): Promise<string | undefined> {
	const { rows } = await sql.query<{ provider: string; expires_at: string }>(
		"DELETE FROM enrollments WHERE token_hash = $1 RETURNING provider, expires_at",
		[await sha256(token)],
	);
	const row = rows[0];
	if (!row || Number(row.expires_at) <= Date.now()) return undefined;
	return row.provider;
}
