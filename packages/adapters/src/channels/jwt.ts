type Jwk = JsonWebKey & { kid?: string };

const CLOCK_SKEW_SECONDS = 300;
const keySets = new Map<string, { at: number; keys: Promise<Jwk[]> }>();

async function keysAt(url: string, refresh = false): Promise<Jwk[]> {
	const held = keySets.get(url);
	if (held && !refresh && Date.now() - held.at < 60 * 60_000) return held.keys;
	const keys = fetch(url, { signal: AbortSignal.timeout(10_000) })
		.then(async (response) => {
			if (!response.ok) throw new Error(`keys answered ${response.status}`);
			return ((await response.json()) as { keys?: Jwk[] }).keys ?? [];
		})
		.catch((error: unknown) => {
			keySets.delete(url);
			throw error;
		});
	keySets.set(url, { at: Date.now(), keys });
	return keys;
}

const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;

export interface JwtCheck {
	jwksUrl: string | (() => Promise<string>);
	issuers: readonly string[];
	audiences: readonly string[];
}

export async function verifyJwt(
	token: string | undefined,
	check: JwtCheck,
): Promise<Record<string, unknown> | undefined> {
	if (!token) return undefined;
	const parts = token.split(".");
	if (parts.length !== 3) return undefined;
	try {
		const header = decode(parts[0]!);
		const claims = decode(parts[1]!);
		if (header.alg !== "RS256") return undefined;
		const url = typeof check.jwksUrl === "string" ? check.jwksUrl : await check.jwksUrl();
		let jwk = (await keysAt(url)).find((key) => key.kid === header.kid);
		if (!jwk) jwk = (await keysAt(url, true)).find((key) => key.kid === header.kid);
		if (!jwk) return undefined;
		const key = await crypto.subtle.importKey(
			"jwk",
			{ kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true } as JsonWebKey,
			{ name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
			false,
			["verify"],
		);
		const signed = await crypto.subtle.verify(
			"RSASSA-PKCS1-v1_5",
			key,
			Buffer.from(parts[2]!, "base64url"),
			new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
		);
		if (!signed) return undefined;
		const now = Math.floor(Date.now() / 1000);
		if (typeof claims.exp !== "number" || claims.exp + CLOCK_SKEW_SECONDS < now) return undefined;
		if (typeof claims.nbf === "number" && claims.nbf - CLOCK_SKEW_SECONDS > now) return undefined;
		if (!check.issuers.includes(String(claims.iss))) return undefined;
		const audiences = Array.isArray(claims.aud) ? claims.aud.map(String) : [String(claims.aud)];
		if (!audiences.some((audience) => check.audiences.includes(audience))) return undefined;
		return claims;
	} catch {
		return undefined;
	}
}

export const bearerToken = (header: string | null | undefined) => /^Bearer (\S+)$/i.exec(header ?? "")?.[1];

export function cachedToken(fetchToken: () => Promise<{ token: string; expiresIn: number }>) {
	let held: { token: string; until: number } | undefined;
	let pending: Promise<string> | undefined;
	return async (): Promise<string> => {
		if (held && held.until > Date.now() + 60_000) return held.token;
		pending ??= fetchToken()
			.then(({ token, expiresIn }) => {
				held = { token, until: Date.now() + expiresIn * 1000 };
				return token;
			})
			.finally(() => (pending = undefined));
		return pending;
	};
}
