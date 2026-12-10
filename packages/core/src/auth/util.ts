const encoder = new TextEncoder();

export function base64url(bytes: Uint8Array): string {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64url(text: string): Uint8Array<ArrayBuffer> {
	const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
	return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

export function randomToken(bytes = 32): string {
	return base64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function sha256(text: string): Promise<string> {
	return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text))));
}

async function hmacKey(secret: string): Promise<CryptoKey> {
	return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
		"sign",
		"verify",
	]);
}

export async function hmac(secret: string, text: string): Promise<string> {
	return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(secret), encoder.encode(text))));
}

export async function safeEqual(a: string, b: string): Promise<boolean> {
	const [x, y] = await Promise.all(
		[a, b].map(async (value) => new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)))),
	);
	let diff = 0;
	for (let i = 0; i < x!.length; i++) diff |= x![i]! ^ y![i]!;
	return diff === 0;
}

export async function hmacVerify(secret: string, text: string, signature: string): Promise<boolean> {
	let bytes: Uint8Array<ArrayBuffer>;
	try {
		bytes = fromBase64url(signature);
	} catch {
		return false;
	}
	if (base64url(bytes) !== signature) return false;
	return crypto.subtle.verify("HMAC", await hmacKey(secret), bytes, encoder.encode(text));
}

export function readCookie(request: Request, name: string): string | undefined {
	for (const part of (request.headers.get("cookie") ?? "").split(";")) {
		const [key, ...value] = part.trim().split("=");
		if (key === name) return value.join("=");
	}
	return undefined;
}

export function cookie(name: string, value: string, options: { path?: string; maxAgeSeconds: number }): string {
	return `${name}=${value}; Path=${options.path ?? "/"}; Max-Age=${options.maxAgeSeconds}; HttpOnly; Secure; SameSite=Lax`;
}

export function safeNext(next: string | null | undefined): string {
	if (!next || !next.startsWith("/")) return "/";
	const base = "https://bots.invalid";
	let url: URL;
	try {
		url = new URL(next, base);
	} catch {
		return "/";
	}
	return url.origin === base && !url.pathname.startsWith("//") ? `${url.pathname}${url.search}${url.hash}` : "/";
}

export function sameSignature(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}

export async function hmacHex(secret: string, message: string): Promise<string> {
	const key = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
	return [...signature].map((b) => b.toString(16).padStart(2, "0")).join("");
}
