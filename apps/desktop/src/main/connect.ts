import type { AuthInteraction, Credential, CredentialStore } from "@knightcode/ai";
import { InMemoryCredentialStore } from "@knightcode/ai/auth/credential-store";
import type { SignInQuestion } from "../shared/host-protocol.ts";

export type ProviderKind = "oauth" | "api_key";

const SIGN_IN_TIMEOUT_MS = 5 * 60_000;

export interface ConnectDeps {
	login(sink: CredentialStore, providerId: string): Promise<Credential>;
	enroll(providerId: string): Promise<{ token: string }>;
	upload(token: string, credential: Credential): Promise<void>;
	localApiKey(providerId: string): Promise<string | undefined>;
}

export type ConnectResult = { provider: string; status: "connected" | "failed"; error?: string };

export function browserInteraction(input: {
	open(url: string): void;
	showCode(code: string): void;
	ask(question: SignInQuestion): Promise<string>;
	signal?: AbortSignal;
}): AuthInteraction {
	const timeout = AbortSignal.timeout(SIGN_IN_TIMEOUT_MS);
	const signal = input.signal ? AbortSignal.any([input.signal, timeout]) : timeout;
	return {
		signal,
		notify(event) {
			if (event.type === "auth_url") input.open(event.url);
			if (event.type === "device_code") {
				input.showCode(event.userCode);
				input.open(event.verificationUri);
			}
		},
		prompt(prompt) {
			if (prompt.type === "select") return Promise.resolve(prompt.options[0]?.id ?? "");
			if (prompt.type === "secret") return Promise.reject(new Error(`"${prompt.message}" cannot be answered here`));
			return new Promise((resolve, reject) => {
				for (const source of [prompt.signal, signal]) {
					source?.addEventListener("abort", () => reject(source.reason), { once: true });
				}
				if (prompt.type === "text")
					input
						.ask({ message: prompt.message, ...(prompt.placeholder ? { placeholder: prompt.placeholder } : {}) })
						.then(resolve, reject);
			});
		},
	};
}

export async function connectProviders(
	providers: { id: string; kind: ProviderKind }[],
	deps: ConnectDeps,
): Promise<ConnectResult[]> {
	const results: ConnectResult[] = [];
	for (const provider of providers) {
		try {
			let credential: Credential;
			if (provider.kind === "api_key") {
				const key = await deps.localApiKey(provider.id);
				if (!key) throw new Error("no API key saved on this computer");
				credential = { type: "api_key", key } as Credential;
			} else {
				const sink = new InMemoryCredentialStore();
				credential = await deps.login(sink, provider.id);
			}
			const { token } = await deps.enroll(provider.id);
			await deps.upload(token, credential);
			results.push({ provider: provider.id, status: "connected" });
		} catch (error) {
			results.push({
				provider: provider.id,
				status: "failed",
				error: error instanceof Error ? error.message : String(error),
			});
		}
	}
	return results;
}
