import { challengeMatches, passkeyChallenge } from "@heygofer/core/auth";
import type { Database } from "@heygofer/ports";
import { verifyPasskeyAssertion } from "../providers/passkey/webauthn/index.ts";

export async function verifyPasskey(
	database: Database,
	appOrigin: string,
	accountId: string,
	digest: string,
	assertion: unknown,
): Promise<boolean> {
	const passkeyId = challengeMatches(assertion, digest);
	if (!passkeyId) return false;
	const { rows } = await database.account(accountId, (sql) =>
		sql.query<{ id: string; public_key: Buffer; counter: string }>(
			"SELECT id, public_key, counter FROM passkeys WHERE id = $1",
			[passkeyId],
		),
	);
	const stored = rows[0];
	if (!stored) return false;
	const verified = await verifyPasskeyAssertion({
		assertion,
		challenge: passkeyChallenge(digest),
		origin: appOrigin,
		passkey: { id: stored.id, publicKey: new Uint8Array(stored.public_key), counter: Number(stored.counter) },
	});
	if (!verified) return false;
	await database.account(accountId, (sql) =>
		sql.query("UPDATE passkeys SET counter = $1 WHERE id = $2", [verified.newCounter, stored.id]),
	);
	return true;
}
