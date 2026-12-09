import { base64url, fromBase64url, hmac, hmacVerify } from "../auth/util.ts";

export interface RunClaims {
	accountId: string;
	botId: string;
	runId: string;
	providers: string[];
	expiresAt: number;
}

export const RUN_TOKEN_TTL_MS = 3 * 60 * 60_000;

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const PREFIX = "coding-run:";

export async function signRunToken(
	secret: string,
	claims: Omit<RunClaims, "expiresAt">,
	ttlMs = RUN_TOKEN_TTL_MS,
): Promise<string> {
	const payload = base64url(
		encoder.encode(JSON.stringify({ ...claims, expiresAt: Date.now() + ttlMs } satisfies RunClaims)),
	);
	return `${payload}.${await hmac(secret, `${PREFIX}${payload}`)}`;
}

export async function verifyRunToken(secret: string, token: string): Promise<RunClaims | undefined> {
	const [payload, signature, extra] = token.split(".");
	if (!payload || !signature || extra !== undefined) return undefined;
	if (!(await hmacVerify(secret, `${PREFIX}${payload}`, signature))) return undefined;
	try {
		const claims = JSON.parse(decoder.decode(fromBase64url(payload))) as RunClaims;
		return claims.expiresAt > Date.now() ? claims : undefined;
	} catch {
		return undefined;
	}
}

export const bearer = (request: Request) => /^Bearer (\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
