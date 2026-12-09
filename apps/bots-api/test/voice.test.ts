// Voice in the app, against a real Postgres (skipped without BOTS_TEST_DATABASE_URL) and a stand-in for the speech
// services: without a key the app says which to add; with the owner's OpenAI key a clip is heard and a reply spoken,
// the reply's Markdown turned into words worth saying first.
import { testServerUrl } from "@knightcode/bots-db/testing";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { accountWithBot, type ApiHarness, openApiHarness, socketTicket, uiSocket } from "./support/api-harness.ts";

const readBytes = (request: IncomingMessage) =>
	new Promise<Buffer>((resolve) => {
		const chunks: Buffer[] = [];
		request.on("data", (chunk: Buffer) => chunks.push(chunk));
		request.on("end", () => resolve(Buffer.concat(chunks)));
	});

describe.skipIf(!testServerUrl)("voice", () => {
	let harness: ApiHarness;
	let front = "";
	const heard: { auth?: string; bytes: number; language?: string; file?: string; type?: string }[] = [];
	const spoken: { auth?: string; input: string; voice: string }[] = [];
	const eleven: { voice: string; text: string; model_id: string; voice_settings?: { speed: number } }[] = [];
	const speech = createServer(async (request, response) => {
		const body = await readBytes(request);
		if (request.url === "/audio/transcriptions") {
			const sent = /filename="([^"]+)"\r\nContent-Type: ([^\r]+)/.exec(body.toString("latin1"));
			heard.push({ auth: request.headers.authorization, bytes: body.length, language: /name="language"\r\n\r\n(\w+)/.exec(body.toString("latin1"))?.[1], file: sent?.[1], type: sent?.[2] });
			return void response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ text: "Book the dentist for Friday." }));
		}
		if (request.url === "/audio/speech") {
			const input = JSON.parse(body.toString()) as { input: string; voice: string };
			spoken.push({ auth: request.headers.authorization, input: input.input, voice: input.voice });
			return void response.writeHead(200, { "content-type": "audio/mpeg" }).end(Buffer.from("ID3 fake mp3"));
		}
		// ElevenLabs: the key check, the account's voices, speech and hearing; Deepgram: speech and hearing.
		const xi = request.headers["xi-api-key"];
		if (request.url === "/user") return void response.writeHead(xi === "el-good" ? 200 : 401, { "content-type": "application/json" }).end("{}");
		if (request.url === "/voices")
			return void response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ voices: [{ voice_id: "abc123XYZ", name: "Rachel" }] }));
		const tts = /^\/text-to-speech\/(\w+)/.exec(request.url ?? "");
		if (tts && xi === "el-good") {
			eleven.push({ voice: tts[1]!, ...(JSON.parse(body.toString()) as { text: string; model_id: string; voice_settings?: { speed: number } }) });
			return void response.writeHead(200, { "content-type": "audio/mpeg" }).end(Buffer.from("ID3 eleven"));
		}
		const deepgram = request.headers.authorization === "Token dg-good";
		if (request.url === "/auth/token") return void response.writeHead(deepgram ? 200 : 401).end("{}");
		if (deepgram && request.url?.startsWith("/speak?model=aura-2-orion-en"))
			return void response.writeHead(200, { "content-type": "audio/mpeg" }).end(Buffer.from("ID3 deepgram"));
		if (deepgram && request.url?.startsWith("/listen?"))
			return void response
				.writeHead(200, { "content-type": "application/json" })
				.end(JSON.stringify({ results: { channels: [{ alternatives: [{ transcript: "Heard by Deepgram." }] }] } }));
		response.writeHead(404).end();
	});

	beforeAll(async () => {
		await new Promise<void>((resolve) => speech.listen(0, "127.0.0.1", resolve));
		harness = await openApiHarness();
		front = (await harness.start({ idleMs: 30_000, meetings: { transcribeUrl: `http://127.0.0.1:${(speech.address() as AddressInfo).port}` } })).base;
	}, 180_000);

	afterAll(async () => {
		await harness?.close();
		await new Promise<void>((resolve) => speech.close(() => resolve()));
	});

	it("hears a clip and speaks a reply with the owner's own key, and says which key to add without one", async () => {
		const { client } = await accountWithBot(front, "Voiced");
		const clip = Buffer.from([82, 73, 70, 70, 0, 0, 0, 0]).toString("base64");
		expect(await (await client.get("/api/voice")).json()).toMatchObject({ hears: false, speaks: false });
		const refused = await client.post("/api/voice/transcribe", { audio: clip, mime: "audio/wav" });
		expect(refused.status).toBe(409);
		expect(((await refused.json()) as { message: string }).message).toMatch(/OpenAI, Groq, OpenRouter, Deepgram, ElevenLabs, Cartesia or Fish Audio key/);
		expect((await client.post("/api/voice/speak", { text: "Hi" })).status).toBe(409);

		expect((await client.post("/api/providers/openai", { apiKey: "sk-test-voice" })).status).toBe(200);
		expect(await (await client.get("/api/voice")).json()).toMatchObject({ hears: true, speaks: true });
		const words = await client.post("/api/voice/transcribe", { audio: clip, mime: "audio/wav", language: "en-GB" });
		expect(await words.json()).toEqual({ text: "Book the dentist for Friday." });
		expect(heard.at(-1)).toMatchObject({ auth: "Bearer sk-test-voice", bytes: expect.any(Number), language: "en" });
		// An iMessage voice note (Opus in Apple's CAF file) is heard as an Ogg file, which the services take.
		const be = (n: number, size: number) => Array.from({ length: size }, (_, i) => Math.floor(n / 256 ** (size - 1 - i)) & 0xff);
		const chunk = (type: string, body: number[]) => [...Buffer.from(type), ...be(0, 4), ...be(body.length, 4), ...body];
		const desc = Buffer.alloc(32);
		desc.writeDoubleBE(24_000, 0);
		desc.write("opus", 8);
		desc.writeUInt32BE(480, 20);
		desc.writeUInt32BE(1, 24);
		const packet = [0x78, 1, 2, 3];
		const caf = Buffer.from([...Buffer.from("caff"), 0, 1, 0, 0, ...chunk("desc", [...desc]), ...chunk("pakt", [...be(1, 8), ...be(480, 8), ...be(0, 4), ...be(0, 4), packet.length]), ...chunk("data", [0, 0, 0, 0, ...packet])]);
		expect(await (await client.post("/api/voice/transcribe", { audio: caf.toString("base64"), mime: "audio/x-caf" })).json()).toEqual({ text: "Book the dentist for Friday." });
		expect(heard.at(-1)).toMatchObject({ file: "Voice.ogg", type: "audio/ogg" });

		const reply = "**Done.** See [the booking](https://x.example/b).\n\n```ts\nconst a = 1;\n```";
		const audio = (await (await client.post("/api/voice/speak", { text: reply, voice: "nova" })).json()) as { audio?: string };
		expect(Buffer.from(audio.audio!, "base64").toString()).toBe("ID3 fake mp3");
		expect(spoken.at(-1)).toEqual({ auth: "Bearer sk-test-voice", input: "Done. See the booking. (a TypeScript code block)", voice: "nova" });
		// Nothing worth saying (an emoji alone): no audio, no call.
		const before = spoken.length;
		expect(await (await client.post("/api/voice/speak", { text: "👍" })).json()).toEqual({});
		expect(spoken.length).toBe(before);
	}, 60_000);

	it("keeps an ElevenLabs key ElevenLabs accepts, lists its voices, and speaks with the one chosen", async () => {
		const { client } = await accountWithBot(front, "Elevens");
		const eleven11 = () => client.get("/api/voice").then(async (response) => ((await response.json()) as { providers: { id: string; connected: boolean; voices: unknown[] }[] }).providers.find((item) => item.id === "elevenlabs"));
		const refused = await client.put("/api/voice/providers/elevenlabs", { apiKey: "el-wrong" });
		expect(refused.status).toBe(409);
		expect(((await refused.json()) as { message: string }).message).toMatch(/did not accept that key/);
		expect(await eleven11()).toMatchObject({ connected: false, voices: [] });
		expect((await client.put("/api/voice/providers/elevenlabs", { apiKey: "el-good" })).status).toBe(200);
		expect(await eleven11()).toEqual({ id: "elevenlabs", name: "ElevenLabs", connected: true, voices: [{ id: "abc123XYZ", name: "Rachel" }] });
		const audio = (await (await client.post("/api/voice/speak", { text: "**Hello** there.", voice: "abc123XYZ", speed: 1.5, provider: "elevenlabs" })).json()) as { audio?: string };
		expect(Buffer.from(audio.audio!, "base64").toString()).toBe("ID3 eleven");
		// Its words worth saying, the fast model, and the speed ElevenLabs takes (at most 1.2).
		expect(eleven.at(-1)).toEqual({ voice: "abc123XYZ", text: "Hello there.", model_id: "eleven_flash_v2_5", voice_settings: { speed: 1.2 } });
		// Without a provider named, the key there is used.
		expect((await client.post("/api/voice/speak", { text: "Hi again" })).status).toBe(200);
		expect((await client.delete("/api/voice/providers/elevenlabs")).status).toBe(200);
		expect(await eleven11()).toMatchObject({ connected: false });
		expect((await client.post("/api/voice/speak", { text: "Hi", provider: "elevenlabs" })).status).toBe(409);
		// Deepgram: its key checked, its voices listed without a call, speech, and hearing with no OpenAI key.
		expect((await client.put("/api/voice/providers/deepgram", { apiKey: "dg-wrong" })).status).toBe(409);
		expect((await client.put("/api/voice/providers/deepgram", { apiKey: "dg-good" })).status).toBe(200);
		const status = (await (await client.get("/api/voice")).json()) as { hears: boolean; providers: { id: string; voices: { id: string }[] }[] };
		expect(status.hears).toBe(true);
		expect(status.providers.find((item) => item.id === "deepgram")!.voices).toContainEqual(expect.objectContaining({ id: "aura-2-orion-en" }));
		const spoken = (await (await client.post("/api/voice/speak", { text: "Hello", voice: "aura-2-orion-en", provider: "deepgram" })).json()) as { audio: string; mime: string };
		expect([Buffer.from(spoken.audio, "base64").toString(), spoken.mime]).toEqual(["ID3 deepgram", "audio/mpeg"]);
		const clip = Buffer.from([82, 73, 70, 70, 0, 0, 0, 0]).toString("base64");
		expect(await (await client.post("/api/voice/transcribe", { audio: clip, mime: "audio/wav" })).json()).toEqual({ text: "Heard by Deepgram." });
	}, 60_000);

	it("keeps a finished call's record in the chat, only for the owner's own bot", async () => {
		const { client, bot } = await accountWithBot(front, "Caller");
		const socket = await uiSocket(front, await socketTicket(client));
		socket.send({ type: "subscribe", botId: bot.id });
		await expect.poll(() => socket.view(bot.id), { timeout: 10_000 }).toBeDefined();
		const startedAt = Date.now() - 185_000;
		const recorded = await client.post(`/api/bots/${bot.id}/calls`, { startedAt, endedAt: Date.now(), turns: 4, approvals: 1 });
		expect(recorded.status).toBe(200);
		await expect
			.poll(() => (socket.view(bot.id)?.entries ?? []).flatMap((entry) => (entry.kind === "event" ? [entry.text] : [])), { timeout: 10_000 })
			.toContain("Voice call · 3 min · 4 turns · 1 approval by voice");
		expect((await client.post("/api/bots/no-such-bot/calls", { startedAt, endedAt: Date.now(), turns: 1, approvals: 0 })).status).toBe(404);
		socket.ws.close();
	});

	it("lets a bot send a voice note with the owner's key, saved to their files and posted in the chat; without a key it says why", async () => {
		const { client, bot, accountId } = await accountWithBot(front, "Narrator");
		const script = (replies: unknown[]) =>
			fetch(`${harness.models.url.replace(/\/v1$/, "")}/__script`, { method: "POST", body: JSON.stringify({ forBot: { Narrator: replies } }) });
		const toolResult = async () => {
			const asked = ((await (await fetch(`${harness.models.url.replace(/\/v1$/, "")}/__requests`)).json()) as { requests: { bot?: string; tool?: string }[] }).requests;
			return asked.filter((request) => request.bot === "Narrator" && request.tool).map((request) => request.tool!).join("\n");
		};
		const socket = await uiSocket(front, await socketTicket(client));
		socket.send({ type: "subscribe", botId: bot.id });
		await expect.poll(() => socket.view(bot.id), { timeout: 10_000 }).toBeDefined();
		const say = async (text: string) => socket.send({ type: "submit", botId: bot.id, text, requestId: `r-${crypto.randomUUID()}` });
		await script([{ tool: "tool_search", args: { query: "send_voice_note" } }, { tool: "send_voice_note", args: { text: "Good morning! Your day is clear." } }, "Done."]);
		await say("Send me a voice note");
		await expect.poll(toolResult, { timeout: 30_000 }).toMatch(/No voice note was sent: voice notes use the owner's own OpenAI key/);

		expect((await client.post("/api/providers/openai", { apiKey: "sk-test-notes" })).status).toBe(200);
		await script([{ tool: "send_voice_note", args: { text: "Good morning! Your day is clear." } }, "Sent it."]);
		await say("Try again");
		await expect.poll(toolResult, { timeout: 30_000 }).toMatch(/Sent: it plays in the chat/);
		expect(spoken.at(-1)).toMatchObject({ auth: "Bearer sk-test-notes", input: "Good morning! Your day is clear." });
		const saved = await harness.database.query<{ name: string; mime: string; kind: string }>("SELECT name, mime, kind FROM files WHERE account_id = $1 AND bot_id = $2", [accountId, bot.id]);
		expect(saved.rows).toEqual([{ name: expect.stringMatching(/^Voice note .+\.mp3$/), mime: "audio/mpeg", kind: "bot-output" }]);
		// It is in the chat as the bot's message, with the note attached.
		await expect
			.poll(() => (socket.view(bot.id)?.entries ?? []).some((entry) => entry.kind === "message" && entry.attachments?.some((file) => file.mime === "audio/mpeg")), { timeout: 10_000 })
			.toBe(true);
		socket.ws.close();
	}, 90_000);
});
