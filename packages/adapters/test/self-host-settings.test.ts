import { afterEach, expect, it, vi } from "vitest";
import { pushKeysFrom } from "../src/bots/inbox.ts";
import { channelSettingsFrom } from "../src/channels/settings.ts";
import { buildE2BTemplate, computerImageFor } from "../src/providers/computer/e2b/index.ts";

afterEach(() => vi.unstubAllGlobals());

it("a server with no MAIL_DOMAIN has no mail domain, so no page shows an address on someone else's domain", () => {
	expect(channelSettingsFrom({}).mailDomain).toBeUndefined();
	expect(channelSettingsFrom({ MAIL_DOMAIN: "Mail.Example.com" }).mailDomain).toBe("mail.example.com");
});

it("mail credentials without MAIL_DOMAIN stop the server with the setting to add", () => {
	expect(() => channelSettingsFrom({ CLOUDFLARE_ACCOUNT_ID: "a", CLOUDFLARE_EMAIL_API_TOKEN: "t" })).toThrow(
		/MAIL_DOMAIN/,
	);
});

it("Web Push names the owner as its contact unless VAPID_SUBJECT says otherwise", () => {
	const keys = { VAPID_PUBLIC_KEY: "public", VAPID_PRIVATE_KEY: "private" };
	expect(pushKeysFrom({ ...keys, OWNER_EMAIL: "me@example.com" })?.subject).toBe("mailto:me@example.com");
	expect(pushKeysFrom({ ...keys, OWNER_EMAIL: "me@example.com", VAPID_SUBJECT: "https://example.com" })?.subject).toBe(
		"https://example.com",
	);
	expect(pushKeysFrom({ OWNER_EMAIL: "me@example.com" })).toBeUndefined();
});

it("the computer image follows the server's release, and a development build takes latest", () => {
	expect(computerImageFor("v0.2.0")).toBe("ghcr.io/knightcodeai/bots-computer:v0.2.0");
	expect(computerImageFor("dev")).toBe("ghcr.io/knightcodeai/bots-computer:latest");
	expect(computerImageFor(undefined)).toBe("ghcr.io/knightcodeai/bots-computer:latest");
});

function e2bApi(statuses: string[]) {
	const calls: { method: string; path: string; body?: unknown; key: string | null }[] = [];
	vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
		const url = new URL(input);
		calls.push({
			method: init.method ?? "GET",
			path: url.pathname,
			...(init.body ? { body: JSON.parse(String(init.body)) } : {}),
			key: new Headers(init.headers).get("x-api-key"),
		});
		if (url.pathname === "/v3/templates") return Response.json({ templateID: "tpl", buildID: "bld" }, { status: 202 });
		if (url.pathname === "/v2/templates/tpl/builds/bld") return new Response(null, { status: 202 });
		const status = statuses.shift() ?? "ready";
		return Response.json({
			status,
			logEntries: [{ message: `now ${status}` }],
			...(status === "error" ? { reason: { message: "image not found" } } : {}),
		});
	});
	return calls;
}

it("builds the computer template in the owner's E2B team from the published image, as root, ready when the bridge answers", async () => {
	const calls = e2bApi(["building", "ready"]);
	const lines: string[] = [];
	const built = await buildE2BTemplate({
		apiKey: "key",
		name: "knightcode-computer",
		image: "ghcr.io/knightcodeai/bots-computer:v0.2.0",
		cpus: 2,
		memoryMb: 4096,
		pollMs: 1,
		log: (line) => lines.push(line),
	});
	expect(built).toEqual({ templateId: "tpl", buildId: "bld" });
	expect(calls.every((call) => call.key === "key")).toBe(true);
	expect(calls[0]).toMatchObject({
		method: "POST",
		path: "/v3/templates",
		body: { name: "knightcode-computer", cpuCount: 2, memoryMB: 4096 },
	});
	expect(calls[1]).toMatchObject({
		method: "POST",
		body: {
			fromImage: "ghcr.io/knightcodeai/bots-computer:v0.2.0",
			steps: [
				{ type: "USER", args: ["root"] },
				{ type: "WORKDIR", args: ["/"] },
			],
			readyCmd: "curl -fsS http://127.0.0.1:8080/health",
		},
	});
	expect((calls[1]!.body as { startCmd: string }).startCmd).toContain("/opt/computer/bridge/server.ts");
	expect(calls.slice(2).map((call) => call.path)).toEqual([
		"/templates/tpl/builds/bld/status",
		"/templates/tpl/builds/bld/status",
	]);
	expect(lines).toContain("now ready");
});

it("a failed build says why", async () => {
	e2bApi(["error"]);
	await expect(
		buildE2BTemplate({ apiKey: "key", name: "t", image: "i", cpus: 2, memoryMb: 4096, pollMs: 1 }),
	).rejects.toThrow(/image not found/);
});
