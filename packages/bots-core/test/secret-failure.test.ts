// A saved secret that fails is only held against when the service clearly says it is wrong: the bot is told which
// failures are passing, may remove a credential only after a clear refusal or the owner's word, and a login refused by
// a site's sign-in page is named as wrong.
import type { VaultItem } from "@knightcode/bots-protocol";
import { afterEach, describe, expect, it } from "vitest";
import { loginSite, originMatches } from "../src/computers/browser-tools.ts";
import { classifyApiFailure, classifyLoginFailure } from "../src/vault/secret-failure.ts";
import { vaultTools } from "../src/vault/tools.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = realFetch;
});

describe("what a failure says about the secret", () => {
	it("only a clear auth failure counts against an API key", () => {
		expect(classifyApiFailure({ status: 401, message: "Unauthorized" })).toBe("invalid");
		expect(classifyApiFailure({ status: 403, message: '{"error":"invalid_api_key"}' })).toBe("invalid");
		expect(classifyApiFailure({ status: 429, message: "Too many requests" })).toBe("transient");
		expect(classifyApiFailure({ status: 503, message: "Service unavailable" })).toBe("transient");
		expect(classifyApiFailure({ status: 402, message: "Your credit balance is too low" })).toBe("check");
		expect(classifyApiFailure({ status: 403, message: "This key may not use that model" })).toBe("check");
	});

	it("reads a sign-in page's words the same way", () => {
		expect(classifyLoginFailure({ step: "login", alert: "Incorrect username or password." })).toBe("invalid");
		expect(classifyLoginFailure({ step: "login", alert: "Too many attempts. Try again later." })).toBe("transient");
		expect(classifyLoginFailure({ step: "code", alert: "That code didn't work." })).toBe("invalid");
		expect(classifyLoginFailure({ step: "login", alert: "Welcome back" })).toBe("check");
	});
});

describe("the bot's vault tools", () => {
	const item: VaultItem = { id: "v1", kind: "api", name: "billing", origin: "https://api.example.com", createdAt: 0 };
	const answer = (status: number, body: string) => {
		globalThis.fetch = (async (input: RequestInfo | URL) => {
			const url = String(input instanceof Request ? input.url : input);
			if (url.startsWith("https://cloudflare-dns.com/"))
				return Response.json({ Answer: [{ type: 1, data: "93.184.216.34" }] });
			return new Response(body, { status });
		}) as typeof fetch;
	};
	const tools = (forgotten: string[]) =>
		vaultTools({
			list: async () => [item],
			reveal: async () => "sk-test",
			forget: async (id) => void forgotten.push(id),
			request: async () => {},
		});
	const call = async (all: ReturnType<typeof tools>, name: string, args: Record<string, unknown>) =>
		(
			(await all
				.find((tool) => tool.name === name)!
				.execute(args as never, undefined as never, undefined as never)) as {
				output: { text: string }[];
			}
		).output[0]!.text;

	it("says a rate limit is passing, and keeps the key when the bot tries to remove it", async () => {
		const forgotten: string[] = [];
		const all = tools(forgotten);
		answer(429, "rate limit exceeded");
		expect(await call(all, "call_with_secret", { name: "billing", url: "https://api.example.com/v1" })).toContain(
			"This looks temporary",
		);
		expect(await call(all, "forget_secret", { name: "billing" })).toMatch(/^Kept billing/);
		expect(forgotten).toEqual([]);
	});

	it("names a refused key as wrong, and lets the bot remove it then (or when the owner asked)", async () => {
		const forgotten: string[] = [];
		const all = tools(forgotten);
		answer(401, '{"error":"invalid api key"}');
		expect(await call(all, "call_with_secret", { name: "billing", url: "https://api.example.com/v1" })).toContain(
			"says billing itself is wrong",
		);
		expect(await call(all, "forget_secret", { name: "billing" })).toBe("Removed billing.");
		expect(await call(tools(forgotten), "forget_secret", { name: "billing", ownerAsked: true })).toBe(
			"Removed billing.",
		);
		expect(forgotten).toEqual(["v1", "v1"]);
	});
});

describe("which pages a saved login fills on", () => {
	it("fills on the same site's sign-in subdomain, never on another site or a neighbour on a shared host", () => {
		expect(loginSite("accounts.shop.example.co.uk")).toBe("example.co.uk");
		expect(originMatches("https://accounts.example.com/login", "https://example.com")).toBe(true);
		expect(originMatches("https://example.com.evil.test/login", "https://example.com")).toBe(false);
		expect(originMatches("http://accounts.example.com/login", "https://example.com")).toBe(false);
		expect(originMatches("https://bob.github.io/", "https://alice.github.io")).toBe(false);
	});

	it("fills on another site only once the owner allowed that exact site", () => {
		expect(originMatches("https://sso.parent.example/login", "https://shop.example")).toBe(false);
		expect(
			originMatches("https://sso.parent.example/login", "https://shop.example", ["https://sso.parent.example"]),
		).toBe(true);
	});
});
