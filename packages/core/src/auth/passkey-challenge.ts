import { base64url, fromBase64url } from "./util.ts";

export const passkeyChallenge = (digest: string) => base64url(new TextEncoder().encode(digest));

export function challengeMatches(assertion: unknown, digest: string): string | undefined {
	const given = assertion as { id?: unknown; response?: { clientDataJSON?: unknown } } | undefined;
	if (typeof given?.id !== "string" || typeof given.response?.clientDataJSON !== "string") return undefined;
	try {
		const data = JSON.parse(new TextDecoder().decode(fromBase64url(given.response.clientDataJSON))) as {
			challenge?: string;
		};
		return data.challenge === passkeyChallenge(digest) ? given.id : undefined;
	} catch {
		return undefined;
	}
}
