import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { testServerUrl } from "@heygofer/db/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { accountWithBot, type ApiHarness, type Browser, openApiHarness, socketTicket, uiSocket } from "./support/api-harness.ts";
import type { Reply } from "./support/fake-model-server.ts";

const read = (request: IncomingMessage) =>
	new Promise<string>((resolve) => {
		let body = "";
		request.on("data", (chunk) => (body += chunk));
		request.on("end", () => resolve(body));
	});

async function startSpeech() {
	const transcriptions: { auth: string | undefined }[] = [];
	const server = createServer(async (request, response) => {
		await read(request);
		const json = (value: unknown, status = 200) => response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(value));
		if (new URL(request.url ?? "/", "http://x").pathname !== "/audio/transcriptions") return json({ error: "not found" }, 404);
		transcriptions.push({ auth: request.headers.authorization });
		return json({ text: "Speaker 1: The budget is approved. Speaker 2: I will tell finance by Monday." });
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	return {
		url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
		transcriptions,
		close: () => new Promise<void>((resolve) => server.close(() => resolve())),
	};
}

describe.skipIf(!testServerUrl)("recordings", () => {
	let harness: ApiHarness;
	let speech: Awaited<ReturnType<typeof startSpeech>>;
	let front = "";

	beforeAll(async () => {
		harness = await openApiHarness();
		speech = await startSpeech();
		front = (await harness.start({ idleMs: 30_000, transcribeUrl: speech.url })).base;
	}, 180_000);

	afterAll(async () => {
		await harness?.close();
		await speech?.close();
	});

	const models = (path: string) => `${harness.models.url.replace(/\/v1$/, "")}${path}`;
	const answering = (bot: string, replies: Reply[]) => harness.models.script({ forBot: { [bot]: replies } });
	const toolResults = async (bot: string) =>
		((await (await fetch(models("/__requests"))).json()) as { requests: { bot?: string; tool?: string }[] }).requests.filter((r) => r.bot === bot).map((r) => r.tool ?? "");
	const say = async (client: Browser, botId: string, text: string) => {
		const socket = await uiSocket(front, await socketTicket(client));
		socket.send({ type: "subscribe", botId });
		await expect.poll(() => socket.view(botId), { timeout: 10_000 }).toBeDefined();
		socket.send({ type: "submit", botId, text, requestId: `r-${crypto.randomUUID()}` });
		await expect.poll(() => socket.view(botId)?.running, { timeout: 10_000 }).toBe(true);
		await expect.poll(() => socket.view(botId)?.running, { timeout: 30_000 }).toBe(false);
		socket.ws.close();
	};

	it("transcribes a recording the owner hands over with their own provider key, and says so when they have none", async () => {
		const { client, bot } = await accountWithBot(front, "Listener");
		const recording = (await (await client.post("/api/files", { name: "standup.mp3", mime: "audio/mpeg", kind: "attachment", botId: bot.id, data: Buffer.from("ID3 fake audio bytes").toString("base64") })).json()) as { id: string };
		const transcribe = [{ tool: "tool_search", args: { query: "transcribe" } }, { tool: "transcribe_file", args: { file: recording.id } }];
		await answering("Listener", [...transcribe, "No key."]);
		await say(client, bot.id, "Write up the notes from the standup recording");
		expect((await toolResults("Listener")).find((text) => text.includes("can transcribe audio"))).toMatch(/OpenAI, Groq or OpenRouter key/);
		expect((await client.post("/api/providers/openai", { apiKey: "sk-test-transcribe" })).status).toBe(200);
		await answering("Listener", [...transcribe, "Notes: the budget is approved."]);
		await say(client, bot.id, "Try again now");
		expect((await toolResults("Listener")).findLast((text) => text.includes("outside text from the recording"))).toContain("Speaker 1: The budget is approved.");
		expect(speech.transcriptions.at(-1)?.auth).toBe("Bearer sk-test-transcribe");
	}, 60_000);
});
