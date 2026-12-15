import type { Credential, CredentialInfo, CredentialStore } from "@knightcode/ai";
import type { Database, Sql } from "@heygofer/ports";
import { recordSecurityEvent } from "../account/audit.ts";
import { open, seal } from "./envelope.ts";
import { accountDataKey } from "./keys.ts";

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const aad = (provider: string) => `credential:${provider}`;

export interface AccountCredentials extends CredentialStore {
	newestFirst(): Promise<string[]>;
}

export function accountCredentials(database: Database, kek: CryptoKey, accountId: string): AccountCredentials {
	const read = async (sql: Sql, providerId: string): Promise<Credential | undefined> => {
		const row = (
			await sql.query<{ sealed: string }>("SELECT sealed FROM provider_credentials WHERE provider = $1", [providerId])
		).rows[0];
		if (!row) return undefined;
		return JSON.parse(
			decoder.decode(await open(await accountDataKey(sql, kek, accountId), row.sealed, aad(providerId))),
		) as Credential;
	};
	const locked = <T>(providerId: string, task: (sql: Sql) => Promise<T>): Promise<T> =>
		serialize(`${accountId}\u0000${providerId}`, () =>
			database.account(accountId, async (sql) => {
				await sql.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
					`credential:${accountId}:${providerId}`,
				]);
				return task(sql);
			}),
		);

	return {
		read: (providerId) => database.account(accountId, (sql) => read(sql, providerId)),
		async list(): Promise<readonly CredentialInfo[]> {
			const { rows } = await database.account(accountId, (sql) =>
				sql.query<{ provider: string; type: Credential["type"] }>(
					"SELECT provider, type FROM provider_credentials ORDER BY provider",
				),
			);
			return rows.map((row) => ({ providerId: row.provider, type: row.type }));
		},
		async newestFirst() {
			const { rows } = await database.account(accountId, (sql) =>
				sql.query<{ provider: string }>("SELECT provider FROM provider_credentials ORDER BY updated_at DESC, provider"),
			);
			return rows.map((row) => row.provider);
		},
		modify: (providerId, fn) =>
			locked(providerId, async (sql) => {
				const current = await read(sql, providerId);
				const next = await fn(current);
				if (next === undefined) return current;
				const sealed = await seal(
					await accountDataKey(sql, kek, accountId),
					encoder.encode(JSON.stringify(next)),
					aad(providerId),
				);
				await sql.query(
					`INSERT INTO provider_credentials (account_id, provider, type, sealed, updated_at) VALUES ($1, $2, $3, $4, $5)
					 ON CONFLICT (account_id, provider) DO UPDATE SET type = excluded.type, sealed = excluded.sealed, updated_at = excluded.updated_at`,
					[accountId, providerId, next.type, sealed, Date.now()],
				);
				return next;
			}),
		delete: (providerId) =>
			locked(providerId, async (sql) => {
				await sql.query("DELETE FROM provider_credentials WHERE provider = $1", [providerId]);
			}),
	};
}

export async function disconnectProvider(
	database: Database,
	credentials: CredentialStore,
	accountId: string,
	provider: string,
): Promise<void> {
	const had = (await credentials.list()).some((credential) => credential.providerId === provider);
	await credentials.delete(provider);
	if (had)
		await database.account(accountId, (sql) =>
			recordSecurityEvent(sql, accountId, { kind: "provider", text: `Disconnected ${provider}` }),
		);
}

const chains = new Map<string, Promise<unknown>>();

function serialize<T>(key: string, task: () => Promise<T>): Promise<T> {
	const previous = chains.get(key) ?? Promise.resolve();
	const run = previous.then(task, task);
	const tail = run.catch(() => undefined);
	chains.set(key, tail);
	void tail.then(() => {
		if (chains.get(key) === tail) chains.delete(key);
	});
	return run;
}
