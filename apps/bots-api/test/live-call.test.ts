// Live calls against a real Postgres (skipped without BOTS_TEST_DATABASE_URL) and a stand-in for OpenAI's live voice
// service: the browser's offer makes a session with the owner's key, which never reaches the browser; the server's
// sideband hands what the owner said to the bot and its answer to the voice; a spoken "hang up" ends the call.
import { testServerUrl } from "@knightcode/bots-db/testing";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type WebSocket, WebSocketServer } from "ws";
import { accountWithBot, type ApiHarness, openApiHarness } from "./support/api-harness.ts";

const readBody = (request: IncomingMessage) =>
	new Promise<string>((resolve) => {
		let body = "";
		request.on("data", (chunk) => (body += chunk));
		request.on("end", () => resolve(body));
	});

describe.skipIf(!testServerUrl)("live calls", () => {
	let harness: ApiHarness;
	let front = "";
	const sessions: { auth?: string; body: { session: Record<string, unknown>; transport: { sdp: string } } }[] = [];
	const sidebands: { auth?: string; socket: WebSocket; got: Record<string, unknown>[] }[] = [];
	const live = createServer(async (request, response) => {
		if (request.method === "POST" && request.url === "/live/sessions") {
			sessions.push({ auth: request.headers.authorization, body: JSON.parse(await readBody(request)) });
			return void response
				.writeHead(201, { "content-type": "application/json" })
				.end(JSON.stringify({ session: { id: `sess_${sessions.length}` }, transport: { sdp: "v=0 answer" } }));
		}
		response.writeHead(404).end();
	});
	const sockets = new WebSocketServer({ noServer: true });
	live.on("upgrade", (request, socket, head) => {
		if (!/^\/live\/sessions\/sess_\d+\/attach$/.test(request.url ?? "")) return socket.destroy();
		sockets.handleUpgrade(request, socket, head, (ws) => {
			const side = { auth: request.headers.authorization, socket: ws, got: [] as Record<string, unknown>[] };
			ws.on("message", (data) => side.got.push(JSON.parse(String(data)) as Record<string, unknown>));
			sidebands.push(side);
		});
	});

	beforeAll(async () => {
		await new Promise<void>((resolve) => live.listen(0, "127.0.0.1", resolve));
		harness = await openApiHarness();
		front = (await harness.start({ idleMs: 30_000, meetings: { transcribeUrl: `http://127.0.0.1:${(live.address() as AddressInfo).port}` } })).base;
	}, 180_000);

	afterAll(async () => {
		for (const client of sockets.clients) client.terminate();
		live.closeAllConnections();
		await harness?.close();
		sockets.close();
		await new Promise<void>((resolve) => live.close(() => resolve()));
	});

	it("starts with the owner's key on the server, hands spoken requests to the bot, says its answer, and hangs up when asked", async () => {
		const { client, bot } = await accountWithBot(front, "Caller");
		const start = () => client.post(`/api/bots/${bot.id}/live-call`, { sdp: "v=0 offer", voice: "cedar" });
		const refused = await start();
		expect(refused.status).toBe(409);
		expect(((await refused.json()) as { message: string }).message).toMatch(/your own OpenAI key/);

		expect((await client.post("/api/providers/openai", { apiKey: "sk-live-test" })).status).toBe(200);
		const started = await start();
		expect(started.status).toBe(200);
		const call = (await started.json()) as { callId: string; sdp: string };
		// The browser gets the session's answer, never the key.
		expect(call.sdp).toBe("v=0 answer");
		expect(JSON.stringify(call)).not.toContain("sk-live-test");
		const session = sessions.at(-1)!;
		expect(session.auth).toBe("Bearer sk-live-test");
		expect(session.body.transport.sdp).toBe("v=0 offer");
		expect(session.body.session).toMatchObject({
			model: "gpt-live-1",
			delegation: { type: "client" },
			audio: { output: { voice: "cedar" } },
			client: { data_channel: { allowed_client_events: ["session.close"] } },
		});
		expect(String(session.body.session.instructions)).toContain("You are Caller");
		// One call at a time.
		expect((await start()).status).toBe(409);

		await expect.poll(() => sidebands.length, { timeout: 10_000 }).toBe(1);
		const side = sidebands[0]!;
		expect(side.auth).toBe("Bearer sk-live-test");
		const say = (event: Record<string, unknown>) => side.socket.send(JSON.stringify(event));
		await fetch(`${harness.models.url.replace(/\/v1$/, "")}/__script`, { method: "POST", body: JSON.stringify({ forBot: { Caller: ["You have **two** meetings today."] } }) });
		say({ type: "session.started" });
		say({ type: "session.input_transcript.delta", delta: "What's on " });
		say({ type: "session.input_transcript.delta", delta: "my plate today?" });
		say({ type: "session.delegation.created", delegation: { id: "d1", target: "client" } });
		// The voice is told the bot is on it, then given the bot's answer as words to say.
		await expect.poll(() => side.got.map((event) => event.type), { timeout: 30_000 }).toContain("session.commentary.append");
		expect(side.got[0]).toMatchObject({ type: "session.thinking.append", delegation_id: "d1" });
		expect(side.got.find((event) => event.type === "session.commentary.append")).toMatchObject({ delegation_id: "d1", content: "You have two meetings today." });
		// The request is in the chat as the owner's message.
		const asked = ((await (await fetch(`${harness.models.url.replace(/\/v1$/, "")}/__requests`)).json()) as { requests: { bot?: string; user: string }[] }).requests;
		expect(asked.some((request) => request.bot === "Caller" && request.user.includes("What's on my plate today?"))).toBe(true);

		// "Okay, bye, hang up": a goodbye, then the session is closed.
		say({ type: "session.input_transcript.delta", delta: "Okay, bye, hang up." });
		say({ type: "session.delegation.created", delegation: { id: "d2", target: "client" } });
		await expect.poll(() => side.got.find((event) => event.type === "session.instructions.append" && event.delegation_id === "d2"), { timeout: 10_000 }).toMatchObject({ content: expect.stringMatching(/goodbye/) });
		await expect.poll(() => side.got.some((event) => event.type === "session.close"), { timeout: 10_000 }).toBe(true);
		say({ type: "session.closed", reason: "client" });
		// Ended: a new call may start, and Hang up ends it (its session is told to close).
		let next: Response | undefined;
		await expect.poll(async () => (next = await start()).status, { timeout: 10_000 }).toBe(200);
		const { callId } = (await next!.json()) as { callId: string };
		await expect.poll(() => sidebands.length, { timeout: 10_000 }).toBe(2);
		expect(await (await client.post("/api/live-call/end", { callId })).json()).toEqual({ ended: true });
		await expect.poll(() => sidebands[1]!.got.some((event) => event.type === "session.close"), { timeout: 10_000 }).toBe(true);
		sidebands[1]!.socket.send(JSON.stringify({ type: "session.closed" }));
		expect(await (await client.post("/api/live-call/end", { callId: "call_unknown" })).json()).toEqual({ ended: false });
	}, 120_000);
});
