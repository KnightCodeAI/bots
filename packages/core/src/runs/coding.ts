import type { CredentialStore } from "@knightcode/ai";
import { refreshStoredOAuthCredential } from "@knightcode/ai/auth/resolve";
import { builtinProviders } from "@knightcode/ai/providers/all";
import type { Sql } from "@bots/ports";
import { readDoc, writeDoc } from "../account/docs.ts";

export type CodingModel = { provider: string; modelId: string; thinking?: string };

const CODING_TOKEN_MIN_MS = 10 * 60_000;

export async function codingSignIn(
	credentials: CredentialStore,
	providerId: string,
): Promise<"oauth" | "api_key" | undefined> {
	const stored = await credentials.read(providerId);
	if (stored?.type !== "oauth") return stored?.type;
	return builtinProviders().some((provider) => provider.id === providerId && provider.auth.oauth) ? "oauth" : undefined;
}

export async function signedInProviders(credentials: CredentialStore): Promise<string[]> {
	return (await credentials.list())
		.filter(
			(item) =>
				item.type === "oauth" &&
				builtinProviders().some((provider) => provider.id === item.providerId && provider.auth.oauth),
		)
		.map((item) => item.providerId);
}

export async function codingCredential(
	credentials: CredentialStore,
	providerId: string,
): Promise<Record<string, unknown>> {
	const oauth = builtinProviders().find((provider) => provider.id === providerId)?.auth.oauth;
	let credential = await credentials.read(providerId);
	if (!oauth || credential?.type !== "oauth")
		throw new Error(`${providerId} is not a provider this account signed in to`);
	const soon = (stored: { expires: number }) => Date.now() + CODING_TOKEN_MIN_MS >= stored.expires;
	if (soon(credential)) {
		credential = await refreshStoredOAuthCredential(credentials, providerId, oauth, soon, AbortSignal.timeout(30_000));
		if (credential?.type !== "oauth") throw new Error(`${providerId} was signed out`);
	}
	const { refresh: _refresh, ...rest } = credential;
	return rest;
}

export async function codingModel(sql: Sql, accountId: string): Promise<CodingModel | undefined> {
	return (await readDoc<CodingModel | null>(sql, accountId, "coding-model", () => null)) ?? undefined;
}

export async function setCodingModel(sql: Sql, accountId: string, model: CodingModel | null): Promise<void> {
	if (!model) {
		await sql.query("DELETE FROM account_docs WHERE key = 'coding-model'");
		return;
	}
	await writeDoc(sql, accountId, "coding-model", {
		provider: model.provider,
		modelId: model.modelId,
		...(model.thinking ? { thinking: model.thinking } : {}),
	});
}
