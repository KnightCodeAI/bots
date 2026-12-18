import { BACKGROUND_CONTEXT } from "@knightcode/chord/context";
import {
	type AssistantMessage,
	createModels,
	fauxAssistantMessage,
	fauxProvider,
	fauxText,
	fauxToolCall,
	type Message,
} from "@knightcode/ai";
import { createRegistry, defineExtension, defineTool, Harness } from "@knightcode/durable";
import { MemoryStorage } from "@knightcode/durable/storage/memory";
import { obj } from "@knightcode/schema";
import { afterEach, expect, it, vi } from "vitest";
import { type BotAgent, botExtensions } from "../src/agent/agent.ts";
import { oldMessageShortener } from "../src/memory/index.ts";

const context = BACKGROUND_CONTEXT;
const STEPS = 60;

async function longToolRun() {
	const faux = fauxProvider();
	const models = createModels();
	models.setProvider(faux.provider);
	const registry = createRegistry();
	const responses: AssistantMessage[] = [];
	const reports: unknown[] = [];
	const agent = {
		settings: async () => ({ name: "Sam" }),
		knowledge: { list: async () => [] },
		gate: {},
		onReply: () => undefined,
		onResponse: (message: AssistantMessage) => void responses.push(message),
	} as unknown as BotAgent;
	registry.install(botExtensions(agent).core);
	registry.install(
		defineExtension({
			name: "pages",
			tools: [
				defineTool({
					name: "read_page",
					description: "Read a page",
					parameters: obj({}),
					execute: async () => ({ output: [{ type: "text" as const, text: "page text ".repeat(300) }] }),
				}),
			],
		}),
	);
	faux.setResponses([
		...Array.from({ length: STEPS }, (_, i) =>
			fauxAssistantMessage([fauxToolCall("read_page", {}, { id: `c${i}` })], { stopReason: "toolUse" }),
		),
		fauxAssistantMessage([fauxText("Read them all.")]),
	]);
	const harness = await Harness.open(
		new MemoryStorage(),
		{ models, registry, now: () => Date.now(), onReport: ({ error }) => void reports.push(error) },
		context,
	);
	const root = await harness.root(context, { agent: { model: { provider: "faux", modelId: "faux-1" } } });
	await (await root.submit({ type: "input", content: "read the pages", requestId: "m1" }, context)).wait(context);
	await harness.waitForIdle(context);
	return { faux, harness, root, responses, reports };
}

afterEach(() => vi.restoreAllMocks());

it("reads a long tool run's earlier messages from the prompt cache instead of writing them again", async () => {
	const { harness, responses, reports } = await longToolRun();
	expect(reports).toEqual([]);
	expect(responses).toHaveLength(STEPS + 1);
	const written = responses.slice(1).map((message) => message.usage.cacheWrite);
	const read = responses.reduce((total, message) => total + message.usage.cacheRead, 0);
	const write = responses.reduce((total, message) => total + message.usage.cacheWrite, 0);
	expect(written.filter((tokens) => tokens > 1_500)).toHaveLength(1);
	expect(write * 10).toBeLessThan(read);
	await harness.close(context);
});

it("shortens the earlier run's long results on the first request after the cache has gone cold", async () => {
	const realNow = Date.now.bind(Date);
	let offset = 0;
	vi.spyOn(Date, "now").mockImplementation(() => realNow() + offset);
	const { faux, harness, root, reports } = await longToolRun();
	offset = 6 * 60_000;
	let sent: readonly Message[] = [];
	faux.setResponses([
		(request) => {
			sent = request.messages;
			return fauxAssistantMessage([fauxText("Here is one more.")]);
		},
	]);
	await (await root.submit({ type: "input", content: "and one more", requestId: "m2" }, context)).wait(context);
	await harness.waitForIdle(context);
	expect(reports).toEqual([]);
	const results = sent.filter((message) => message.role === "toolResult");
	expect(results).toHaveLength(STEPS);
	expect(JSON.stringify(results[0]!.content)).toContain("shortened; read_history has the rest");
	expect(JSON.stringify(results.at(-1)!.content)).not.toContain("shortened");
	await harness.close(context);
});

class LastingStorage extends MemoryStorage {
	override async close(): Promise<void> {}
}

it("keeps the cut when the bot is closed and opened again between two turns", async () => {
	const storage = new LastingStorage();
	const faux = fauxProvider();
	const models = createModels();
	models.setProvider(faux.provider);
	const reports: unknown[] = [];
	const requests: (readonly Message[])[] = [];
	const shortenOld = oldMessageShortener();
	const agent = {
		settings: async () => ({ name: "Sam" }),
		knowledge: { list: async () => [] },
		gate: {},
		onReply: () => undefined,
		shortenOld,
	} as unknown as BotAgent;
	const pages = defineExtension({
		name: "pages",
		tools: [
			defineTool({
				name: "read_page",
				description: "Read a page",
				parameters: obj({}),
				execute: async () => ({ output: [{ type: "text" as const, text: "page text ".repeat(300) }] }),
			}),
		],
	});
	const open = async () => {
		const registry = createRegistry();
		registry.install(botExtensions(agent).core);
		registry.install(pages);
		const harness = await Harness.open(
			storage,
			{ models, registry, onReport: ({ error }) => void reports.push(error) },
			context,
		);
		return {
			harness,
			root: await harness.root(context, { agent: { model: { provider: "faux", modelId: "faux-1" } } }),
		};
	};
	const record = (message: AssistantMessage) => (request: { messages: readonly Message[] }) => {
		requests.push(request.messages);
		return message;
	};
	faux.setResponses([
		...Array.from({ length: 40 }, (_, i) =>
			record(fauxAssistantMessage([fauxToolCall("read_page", {}, { id: `c${i}` })], { stopReason: "toolUse" })),
		),
		record(fauxAssistantMessage([fauxText("Read them all.")])),
		record(fauxAssistantMessage([fauxText("Here is one more.")])),
	]);
	const first = await open();
	await (await first.root.submit({ type: "input", content: "read the pages", requestId: "m1" }, context)).wait(context);
	await first.harness.waitForIdle(context);
	await first.harness.close(context);
	const second = await open();
	await (await second.root.submit({ type: "input", content: "and one more", requestId: "m2" }, context)).wait(context);
	await second.harness.waitForIdle(context);
	await second.harness.close(context);
	expect(reports).toEqual([]);
	const [before, after] = requests.slice(-2) as [readonly Message[], readonly Message[]];
	expect(JSON.stringify(after.slice(0, before.length))).toBe(JSON.stringify(before));
});
