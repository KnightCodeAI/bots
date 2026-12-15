import type { Sql } from "@heygofer/ports";
import { createDataKey, unwrapDataKey } from "./envelope.ts";

export async function importKek(base64: string): Promise<CryptoKey> {
	const raw = Uint8Array.from(atob(base64.trim()), (c) => c.charCodeAt(0));
	if (raw.length !== 32) throw new Error("ENCRYPTION_KEY must be 32 bytes, base64");
	return crypto.subtle.importKey("raw", raw, "AES-KW", false, ["wrapKey", "unwrapKey"]);
}

export async function accountDataKey(sql: Sql, kek: CryptoKey, accountId: string): Promise<CryptoKey> {
	const stored = await wrappedKey(sql, accountId);
	if (stored) return unwrapDataKey(kek, stored);
	const { wrapped } = await createDataKey(kek);
	await sql.query(
		"INSERT INTO account_keys (account_id, wrapped, created_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
		[accountId, wrapped, Date.now()],
	);
	return unwrapDataKey(kek, (await wrappedKey(sql, accountId))!);
}

async function wrappedKey(sql: Sql, accountId: string): Promise<string | undefined> {
	const { rows } = await sql.query<{ wrapped: string }>("SELECT wrapped FROM account_keys WHERE account_id = $1", [
		accountId,
	]);
	return rows[0]?.wrapped;
}
