import { createServer, type Server } from "node:http";
import type { CredentialStore } from "@knightcode/ai";
import { afterEach, describe, expect, it } from "vitest";
import { imessage } from "../src/providers/messaging/imessage/index.ts";
import { slack } from "../src/providers/messaging/slack/index.ts";
import { whatsapp } from "../src/providers/messaging/whatsapp/index.ts";

let server: Server | undefined;
afterEach(() => new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve())));

async function recorder(answer: (path: string) => { status?: number; body: unknown }) {
	const calls: { path: string; body: Record<string, unknown> }[] = [];
	server = createServer((request, response) => {
		let raw = "";
		request.on("data", (chunk) => (raw += chunk));
		request.on("end", () => {
			const path = request.url ?? "";
			calls.push({ path, body: JSON.parse(raw || "{}") as Record<string, unknown> });
			const { status = 200, body } = answer(path);
			response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
		});
	});
	await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
	return { origin: `http://127.0.0.1:${(server.address() as { port: number }).port}`, calls };
}

const link = (channel: "slack" | "whatsapp" | "imessage", externalChat: string) => ({
	channel,
	externalChat,
	accountId: "acct",
	botId: "b",
	mode: "direct" as const,
});

describe("a bot's reaction in a chat app", () => {
	it("Slack: adds the named emoji to the owner's message, and says no when the install lacks the scope", async () => {
		let scoped = true;
		const { origin, calls } = await recorder(() => ({
			body: scoped ? { ok: true } : { ok: false, error: "missing_scope" },
		}));
		const app = slack({
			apiUrl: `${origin}/api`,
			sessionSecret: "unused",
			appOrigin: "https://bots.example",
			token: async () => "xoxb-test",
		});
		expect(await app.sender.react!(link("slack", "T1:D1"), "D1:1700000000.0001", "❤️")).toBe(true);
		expect(calls[0]).toEqual({
			path: "/api/reactions.add",
			body: { channel: "D1", timestamp: "1700000000.0001", name: "heart" },
		});
		expect(await app.sender.react!(link("slack", "T1:D1"), "D1:1.2", "👍🏽")).toBe(true);
		expect(calls[1]!.body.name).toBe("+1");
		expect(await app.sender.react!(link("slack", "T1:D1"), "D1:1.2", "🦊")).toBe(false);
		scoped = false;
		expect(await app.sender.react!(link("slack", "T1:D1"), "D1:1.2", "😂")).toBe(false);
		expect(calls).toHaveLength(3);
	});

	it("WhatsApp: sends a reaction message pointing at the owner's message", async () => {
		const { origin, calls } = await recorder(() => ({ body: { messages: [{ id: "wamid.2" }] } }));
		const app = whatsapp({
			accessToken: "t",
			phoneNumberId: "555",
			appSecret: "s",
			verifyToken: "v",
			apiUrl: origin,
		});
		expect(await app.sender.react!(link("whatsapp", "15550001111"), "wamid.1", "❤️")).toBe(true);
		expect(calls[0]).toEqual({
			path: "/555/messages",
			body: {
				messaging_product: "whatsapp",
				recipient_type: "individual",
				to: "15550001111",
				type: "reaction",
				reaction: { message_id: "wamid.1", emoji: "❤️" },
			},
		});
	});

	it("iMessage: sends a tapback through BlueBubbles, and says no for an emoji with no tapback or a refused call", async () => {
		let privateApi = true;
		const { origin, calls } = await recorder(() =>
			privateApi ? { body: { status: 200 } } : { status: 500, body: { error: "Private API is not enabled" } },
		);
		const credentials = {
			read: async () => ({ type: "api_key", key: JSON.stringify({ url: origin, password: "pw", hookHash: "h" }) }),
		} as unknown as CredentialStore;
		const app = imessage({ credentials: () => credentials, appOrigin: "https://bots.example" });
		expect(await app.sender.react!(link("imessage", "acct/iMessage;-;+15550001111"), "msg-guid", "😂")).toBe(true);
		expect(calls[0]).toEqual({
			path: "/api/v1/message/react?password=pw",
			body: { chatGuid: "iMessage;-;+15550001111", selectedMessageGuid: "msg-guid", reaction: "laugh" },
		});
		expect(await app.sender.react!(link("imessage", "acct/iMessage;-;+15550001111"), "msg-guid", "🦊")).toBe(false);
		privateApi = false;
		expect(await app.sender.react!(link("imessage", "acct/iMessage;-;+15550001111"), "msg-guid", "❤️")).toBe(false);
		expect(calls.map((call) => call.body.reaction)).toEqual(["laugh", "love"]);
	});

	it("iMessage: a stored server of the wrong shape reads as not connected", async () => {
		for (const key of [
			"not json",
			JSON.stringify({ url: "https://mac.example" }),
			JSON.stringify({ photon: {}, hookHash: "h" }),
		]) {
			const credentials = { read: async () => ({ type: "api_key", key }) } as unknown as CredentialStore;
			const app = imessage({ credentials: () => credentials, appOrigin: "https://bots.example" });
			expect(await app.status("acct")).toBeUndefined();
		}
	});
});
