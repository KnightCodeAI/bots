import type { Credential, CredentialStore } from "@knightcode/ai";
import { defaultModelPerProvider } from "@knightcode/ai/default-models";
import type { Account, ProviderConnection } from "@bots/protocol";
import type { Database } from "@bots/ports";
import { markOnboarding } from "../account/account.ts";
import { recordSecurityEvent } from "../account/audit.ts";
import { AccountState } from "../account/state.ts";
import { accountModels, listProviders, type ModelsConfig } from "../bots/models.ts";
import type { AccountCredentials } from "./credentials.ts";
import { spendEnrollment } from "./enrollment.ts";
import { ProviderError } from "../bots/provider-fields.ts";

export interface ProviderAccess {
	database: Database;
	models: ModelsConfig;
	credentials: AccountCredentials;
	accountId: string;
	checkKey?: boolean;
}

export type KeyVerdict = "works" | "busy" | "wrong_key" | "no_credit" | "unchecked";

export function keyVerdict(message: string): KeyVerdict {
	// Checked before "busy": OpenAI answers a used-up quota with 429.
	if (
		/\b402\b|insufficient[_ ](?:quota|credits?|balance|funds)|credit balance|exceeded your current quota|payment required|billing/i.test(
			message,
		)
	)
		return "no_credit";
	if (
		/\b40[13]\b|invalid[_ ](?:api[_ ])?key|incorrect api key|api key not valid|unauthori[sz]ed|authentication|invalid x-api-key|permission[_ ]denied/i.test(
			message,
		)
	)
		return "wrong_key";
	if (/\b429\b|\b529\b|rate.?limit|overloaded|too many requests/i.test(message)) return "busy";
	return "unchecked";
}

async function checkStoredKey(access: ProviderAccess, provider: string): Promise<KeyVerdict> {
	const models = accountModels(access.models, access.credentials);
	const preferred = defaultModelPerProvider[provider as keyof typeof defaultModelPerProvider];
	const model =
		(preferred ? models.getModel(provider, preferred) : undefined) ??
		models
			.getModels(provider)
			.filter((candidate) => candidate.input.includes("text"))
			.toSorted((a, b) => a.cost.input - b.cost.input)[0];
	if (!model) return "unchecked";
	const reply = await models
		.completeSimple(
			model,
			{ messages: [{ role: "user", content: "Reply with: ok", timestamp: Date.now() }] },
			{ maxTokens: 16, signal: AbortSignal.timeout(20_000) },
		)
		.catch((error: unknown) => ({
			stopReason: "error" as const,
			errorMessage: error instanceof Error ? error.message : String(error),
		}));
	return reply.stopReason === "error" ? keyVerdict(reply.errorMessage ?? "") : "works";
}

export async function connectApiKey(
	access: ProviderAccess,
	provider: string,
	key: string,
	env?: Record<string, string>,
): Promise<ProviderConnection> {
	const known = (await listProviders(access.models, access.credentials)).find(
		(candidate) => candidate.provider === provider,
	);
	if (!known) throw new ProviderError(404, "unknown_provider", `There is no provider ${provider}`);
	if (known.kind !== "api_key")
		throw new ProviderError(400, "sign_in_only", `${known.name} connects with a sign-in, not an API key`);
	const before = access.checkKey ? await access.credentials.read(provider) : undefined;
	await access.credentials.modify(
		provider,
		async () => ({ type: "api_key", key, ...(env ? { env } : {}) }) as Credential,
	);
	const verdict = access.checkKey ? await checkStoredKey(access, provider) : "unchecked";
	if (verdict === "wrong_key" || verdict === "no_credit") {
		if (before) await access.credentials.modify(provider, async () => before);
		else await access.credentials.delete(provider);
		throw verdict === "wrong_key"
			? new ProviderError(
					400,
					"wrong_key",
					`${known.name} refused this key. Check it was copied whole, from the right account, and that it is still active.`,
				)
			: new ProviderError(
					400,
					"no_credit",
					`This ${known.name} key works, but its account has no credit left. Add credit with ${known.name}, then add the key again.`,
				);
	}
	await connected(access, provider, `Connected ${provider} with an API key`);
	return { ...known, status: "connected" };
}

export async function completeEnrollment(
	access: ProviderAccess,
	provider: string,
	token: string,
	credential: Credential,
): Promise<ProviderConnection | undefined> {
	const enrolled = await access.database.account(access.accountId, (sql) => spendEnrollment(sql, token));
	if (!enrolled || enrolled !== provider) return undefined;
	await access.credentials.modify(provider, async () => credential);
	await connected(access, provider, `Signed in to ${provider} from the desktop app`);
	return (await listProviders(access.models, access.credentials)).find((candidate) => candidate.provider === provider);
}

export async function signedInToProvider(access: ProviderAccess, provider: string): Promise<void> {
	await connected(access, provider, `Signed in to ${provider}`);
}

export async function fillDefaultModel(
	access: ProviderAccess,
	providers?: readonly string[],
): Promise<Account["defaultModel"]> {
	const current = await access.database.account(
		access.accountId,
		async (sql) => (await new AccountState(sql, access.accountId).profile()).defaultModel,
	);
	if (current) return current;
	const candidates = providers ?? (await access.credentials.newestFirst());
	const available = await accountModels(access.models, access.credentials)
		.getAvailable()
		.catch(() => []);
	for (const provider of candidates) {
		const modelId = defaultModelPerProvider[provider as keyof typeof defaultModelPerProvider];
		if (!modelId || !available.some((model) => model.provider === provider && model.id === modelId)) continue;
		await access.database.account(access.accountId, (sql) =>
			new AccountState(sql, access.accountId).updateProfile({ defaultModel: { provider, modelId } }),
		);
		return { provider, modelId };
	}
	return undefined;
}

export async function resolveAuth(
	models: ModelsConfig,
	credentials: CredentialStore,
	provider: string,
): Promise<boolean> {
	return (await accountModels(models, credentials).getAuth(provider)) !== undefined;
}

async function connected(access: ProviderAccess, provider: string, text: string): Promise<void> {
	await access.database.account(access.accountId, async (sql) => {
		await recordSecurityEvent(sql, access.accountId, { kind: "provider", text });
		await markOnboarding(sql, access.accountId, "providers");
	});
	await fillDefaultModel(access, [provider]);
}
