import type { ApiKey } from "@heygofer/protocol";
import type { Database, Sql } from "@heygofer/ports";
import { randomToken, sha256 } from "../auth/util.ts";

export const API_KEY_PREFIX = "kcb_";
export const API_KEYS_MAX = 20;
const USED_EVERY_MS = 60_000;

export type ApiScope = ApiKey["scope"];

export interface KeyPrincipal {
	accountId: string;
	keyId: string;
	name: string;
	scope: ApiScope;
	outside: boolean;
	bots?: string[];
}

export class ApiKeyError extends Error {
	readonly code: "invalid" | "full" | "not_found";
	constructor(code: ApiKeyError["code"], message: string) {
		super(message);
		this.code = code;
	}
}

type Row = {
	id: string;
	name: string;
	hint: string;
	scope: ApiScope;
	outside: boolean;
	bots: string[] | null;
	created_at: string;
	last_used_at: string | null;
};

const entity = (row: Row): ApiKey => ({
	id: row.id,
	name: row.name,
	hint: row.hint,
	scope: row.scope,
	outside: row.outside,
	...(row.bots ? { bots: row.bots } : {}),
	createdAt: Number(row.created_at),
	...(row.last_used_at ? { lastUsedAt: Number(row.last_used_at) } : {}),
});

export async function createApiKey(
	sql: Sql,
	accountId: string,
	input: { name: string; scope: ApiScope; outside?: boolean; bots?: string[] },
	now = Date.now(),
): Promise<{ key: string; apiKey: ApiKey }> {
	const name = input.name.trim().slice(0, 60);
	if (!name) throw new ApiKeyError("invalid", "Give the key a name, such as the script or agent that uses it.");
	if (input.scope !== "read" && input.scope !== "work") throw new ApiKeyError("invalid", "A key reads or sends work.");
	const bots = input.bots?.length ? [...new Set(input.bots)].slice(0, 100) : undefined;
	if (bots) {
		const { rows } = await sql.query<{ id: string }>(
			"SELECT id FROM bots WHERE account_id = $1 AND id IN (SELECT jsonb_array_elements_text($2::jsonb))",
			[accountId, JSON.stringify(bots)],
		);
		if (rows.length !== bots.length) throw new ApiKeyError("invalid", "One of those bots is not yours.");
	}
	const { rows: live } = await sql.query<{ count: string }>(
		"SELECT count(*) AS count FROM api_keys WHERE account_id = $1 AND revoked_at IS NULL",
		[accountId],
	);
	if (Number(live[0]?.count ?? 0) >= API_KEYS_MAX)
		throw new ApiKeyError("full", `You have ${API_KEYS_MAX} keys. Revoke one you no longer use first.`);
	const key = `${API_KEY_PREFIX}${randomToken(32)}`;
	const row: Row = {
		id: `key_${randomToken(9)}`,
		name,
		hint: key.slice(-4),
		scope: input.scope,
		outside: input.outside === true,
		bots: bots ?? null,
		created_at: String(now),
		last_used_at: null,
	};
	await sql.query(
		"INSERT INTO api_keys (id, account_id, name, key_hash, hint, scope, outside, bots, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
		[
			row.id,
			accountId,
			name,
			await sha256(key),
			row.hint,
			row.scope,
			row.outside,
			bots ? JSON.stringify(bots) : null,
			now,
		],
	);
	return { key, apiKey: entity(row) };
}

export async function listApiKeys(sql: Sql): Promise<ApiKey[]> {
	const { rows } = await sql.query<Row>(
		"SELECT id, name, hint, scope, outside, bots, created_at, last_used_at FROM api_keys WHERE revoked_at IS NULL ORDER BY created_at DESC",
	);
	return rows.map(entity);
}

export async function revokeApiKey(sql: Sql, id: string, now = Date.now()): Promise<ApiKey | undefined> {
	const { rows } = await sql.query<Row>(
		"UPDATE api_keys SET revoked_at = $2 WHERE id = $1 AND revoked_at IS NULL RETURNING id, name, hint, scope, outside, bots, created_at, last_used_at",
		[id, now],
	);
	return rows[0] ? entity(rows[0]) : undefined;
}

export function bearerKey(authorization: string | undefined | null): string | undefined {
	const token = /^Bearer (\S+)$/.exec(authorization ?? "")?.[1];
	return token?.startsWith(API_KEY_PREFIX) ? token : undefined;
}

export async function keyPrincipal(db: Database, key: string, now = Date.now()): Promise<KeyPrincipal | undefined> {
	const hash = await sha256(key);
	const { rows } = await db.system("api key: read", (sql) =>
		sql.query<{
			id: string;
			account_id: string;
			name: string;
			scope: ApiScope;
			outside: boolean;
			bots: string[] | null;
			last_used_at: string | null;
		}>(
			"SELECT k.id, k.account_id, k.name, k.scope, k.outside, k.bots, k.last_used_at FROM api_keys k WHERE k.key_hash = $1 AND k.revoked_at IS NULL AND NOT EXISTS (SELECT 1 FROM deleted_accounts d WHERE d.account_id = k.account_id)",
			[hash],
		),
	);
	const row = rows[0];
	if (!row) return undefined;
	if (now - Number(row.last_used_at ?? 0) > USED_EVERY_MS)
		await db
			.system("api key: used", (sql) => sql.query("UPDATE api_keys SET last_used_at = $2 WHERE id = $1", [row.id, now]))
			.catch(() => undefined);
	return {
		accountId: row.account_id,
		keyId: row.id,
		name: row.name,
		scope: row.scope,
		outside: row.outside,
		...(row.bots ? { bots: row.bots } : {}),
	};
}

export const API_REQUESTS_PER_MINUTE = 120;
const WINDOW_MS = 60_000;

export async function countKeyRequest(
	db: Database,
	keyId: string,
	now = Date.now(),
): Promise<{ allowed: boolean; retryAfterS: number }> {
	const { rows } = await db.system("api key: count", (sql) =>
		sql.query<{ window_started_at: string; window_requests: number }>(
			`UPDATE api_keys SET
				window_started_at = CASE WHEN window_started_at IS NULL OR window_started_at <= $2::bigint - ${WINDOW_MS} THEN $2::bigint ELSE window_started_at END,
				window_requests = CASE WHEN window_started_at IS NULL OR window_started_at <= $2::bigint - ${WINDOW_MS} THEN 1 ELSE window_requests + 1 END
			WHERE id = $1 RETURNING window_started_at, window_requests`,
			[keyId, now],
		),
	);
	const row = rows[0];
	if (!row) return { allowed: false, retryAfterS: WINDOW_MS / 1000 };
	return {
		allowed: row.window_requests <= API_REQUESTS_PER_MINUTE,
		retryAfterS: Math.max(1, Math.ceil((Number(row.window_started_at) + WINDOW_MS - now) / 1000)),
	};
}

export const keyReaches = (principal: KeyPrincipal, botId: string) => !principal.bots || principal.bots.includes(botId);
