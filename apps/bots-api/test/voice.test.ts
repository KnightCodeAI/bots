// Voice in the app, against a real Postgres (skipped without BOTS_TEST_DATABASE_URL) and a stand-in for the speech
// services: without a key the app says which to add; with the owner's OpenAI key a clip is heard and a reply spoken,
// the reply's Markdown turned into words worth saying first.
import { testServerUrl } from "@knightcode/bots-db/testing";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { accountWithBot, type ApiHarness, openApiHarness } from "./support/api-harness.ts";

const readBytes = (request: IncomingMessage) =>
	new Promise<Buffer>((resolve) => {
		const chunks: Buffer[] = [];
		request.on("data", (chunk: Buffer) => chunks.push(chunk));
		request.on("end", () => resolve(Buffer.concat(chunks)));
	});

describe.skipIf(!testServerUrl)("voice", () => {
	let harness: ApiHarness;
	let front = "";
	const heard: { auth?: string; bytes: number; language?: string }[] = [];
	const spoken: { auth?: string; input: string; voice: string }[] = [];
	const speech = createServer(async (request, response) => {
		const body = await readBytes(request);
		if (request.url === "/audio/transcriptions") {
			heard.push({ auth: request.headers.authorization, bytes: body.length, language: /name="language"\r\n\r\n(\w+)/.exec(body.toString("latin1"))?.[1] });
			return void response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ text: "Book the dentist for Friday." }));
		}
		if (request.url === "/audio/speech") {
			const input = JSON.parse(body.toString()) as { input: string; voice: string };
			spoken.push({ auth: request.headers.authorization, input: input.input, voice: input.voice });
			return void response.writeHead(200, { "content-type": "audio/mpeg" }).end(Buffer.from("ID3 fake mp3"));
		}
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
		const clip = new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0]);
		const post = (path: string, body: BodyInit, type: string) =>
			fetch(`${front}${path}`, { method: "POST", headers: { cookie: client.cookie(), "content-type": type, origin: front }, body });
		expect(await (await client.get("/api/voice")).json()).toMatchObject({ hears: false, speaks: false });
		const refused = await post("/api/voice/transcribe", clip, "audio/wav");
		expect(refused.status).toBe(409);
		expect(((await refused.json()) as { message: string }).message).toMatch(/OpenAI, Groq or OpenRouter key/);
		expect((await post("/api/voice/speak", JSON.stringify({ text: "Hi" }), "application/json")).status).toBe(409);

		expect((await client.post("/api/providers/openai", { apiKey: "sk-test-voice" })).status).toBe(200);
		expect(await (await client.get("/api/voice")).json()).toMatchObject({ hears: true, speaks: true });
		const words = await post("/api/voice/transcribe?language=en-GB", clip, "audio/wav");
		expect(await words.json()).toEqual({ text: "Book the dentist for Friday." });
		expect(heard.at(-1)).toEqual({ auth: "Bearer sk-test-voice", bytes: expect.any(Number), language: "en" });

		const audio = await post("/api/voice/speak", JSON.stringify({ text: "**Done.** See [the booking](https://x.example/b).\n\n```ts\nconst a = 1;\n```", voice: "nova" }), "application/json");
		expect(audio.headers.get("content-type")).toBe("audio/mpeg");
		expect(new TextDecoder().decode(await audio.arrayBuffer())).toBe("ID3 fake mp3");
		expect(spoken.at(-1)).toEqual({ auth: "Bearer sk-test-voice", input: "Done. See the booking. (a TypeScript code block)", voice: "nova" });
		// Nothing worth saying (an emoji alone): no audio, no call.
		const before = spoken.length;
		expect((await post("/api/voice/speak", JSON.stringify({ text: "👍" }), "application/json")).status).toBe(204);
		expect(spoken.length).toBe(before);
	}, 60_000);
});
