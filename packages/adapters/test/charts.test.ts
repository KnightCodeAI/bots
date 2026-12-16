import { createServer, type Server } from "node:http";
import { afterEach, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { chartPng, cmapRanges, replyWithCharts, textWidth } from "../src/channels/charts.ts";
import { slack } from "../src/providers/messaging/slack/index.ts";
import { shaperFor } from "../src/channels/shaped-text.ts";

const bar = {
	kind: "bar" as const,
	title: "Sales",
	labels: ["Jan", "Feb"],
	series: [{ name: "Units", values: [3, 5] }],
};
const block = (spec: unknown) => `\`\`\`chart\n${JSON.stringify(spec)}\n\`\`\``;

const size = (png: Uint8Array) => {
	const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
	return { signature: [...png.subarray(0, 4)], width: view.getUint32(16), height: view.getUint32(20) };
};

it("draws the chart to a PNG, with its words drawn in the bundled font", async () => {
	const png = (await chartPng(bar))!;
	expect(size(png)).toMatchObject({ signature: [0x89, 0x50, 0x4e, 0x47], width: 1120 });
	expect(size(png).height).toBeGreaterThan(400);
	const other = (await chartPng({ ...bar, title: "Salez" }))!;
	expect(other.length).toBeGreaterThan(2_000);
	expect(Buffer.from(other).equals(Buffer.from(png))).toBe(false);
	expect(Buffer.from((await chartPng(bar))!).equals(Buffer.from(png))).toBe(true);
});

it("draws a chart in every script a bundled font shapes, with real glyphs rather than empty boxes", async () => {
	const scripts: [string, string, string][] = [
		["Cyrillic", "Продажи", "Выручка"],
		["Greek", "Πωλήσεις", "Κόστος"],
		["Chinese", "月度销售额", "季度销售额"],
		["Japanese", "月別売上", "ひらがな"],
		["Korean", "월별 매출", "분기 매출"],
		["Arabic", "المبيعات حسب المنطقة", "الإيرادات حسب الفرع"],
		["Devanagari", "महीने के अनुसार बिक्री", "नमस्ते मार्च"],
	];
	for (const [script, one, two] of scripts) {
		const spec = (title: string) => ({
			kind: "pie" as const,
			title,
			labels: [one, two],
			series: [{ name: two, values: [3, 5] }],
		});
		const first = await chartPng(spec(one));
		const second = await chartPng(spec(`${two.slice(0, one.length)}${one.slice(two.length)}`));
		expect(first, script).toBeDefined();
		expect(Buffer.from(first!).equals(Buffer.from(second!)), script).toBe(false);
	}
	const vowel = await chartPng({ ...bar, title: "सार" });
	expect(Buffer.from(vowel!).equals(Buffer.from((await chartPng({ ...bar, title: "सर" }))!))).toBe(false);
	expect(await chartPng({ ...bar, title: "মাসিক বিক্রি" })).toBeUndefined();
	expect(await chartPng({ ...bar, title: "売上 매출" })).toBeUndefined();
});

it("shapes Devanagari after Latin text as Devanagari, with conjuncts narrower than their parts", async () => {
	const devanagari = createRequire(import.meta.url).resolve(
		"@expo-google-fonts/noto-sans-devanagari/400Regular/NotoSansDevanagari_400Regular.ttf",
	);
	const shaper = await shaperFor(devanagari);
	expect(shaper.width("क्ष", 16)).toBeLessThan(shaper.width("क", 16) + shaper.width("्", 16) + shaper.width("ष", 16));
	const joined = "\u0915\u094D\u200D\u0937";
	expect(shaper.width(joined, 16)).not.toBeCloseTo(
		shaper.width("\u0915\u094D", 16) + shaper.width("\u200D", 16) + shaper.width("\u0937", 16),
		1,
	);
	expect(shaper.width("Q1 बिक्री", 16)).toBeCloseTo(shaper.width("Q1 ", 16) + shaper.width("बिक्री", 16), 3);
	const mixed = shaper.outline('<text x="0" y="20" font-size="16">Q1 बिक्री</text>');
	const alone = shaper.outline('<text x="0" y="20" font-size="16">बिक्री</text>');
	const paths = (svg: string) => [...svg.matchAll(/ d="([^"]*)"/g)].map((match) => match[1]);
	expect(paths(mixed).slice(-paths(alone).length)).toEqual(paths(alone));
});

it("reads which characters a whole font holds from its cmap", async () => {
	const file = createRequire(import.meta.url).resolve(
		"@expo-google-fonts/noto-sans-arabic/400Regular/NotoSansArabic_400Regular.ttf",
	);
	const ranges = cmapRanges(new Uint8Array(await readFile(file)));
	const holds = (char: string) =>
		ranges.some(([low, high]) => char.codePointAt(0)! >= low && char.codePointAt(0)! <= high);
	for (const char of "ابتثجحخ0123456789: …") expect(holds(char), char).toBe(true);
	expect(holds("Я")).toBe(false);
});

it("measures a label in the bundled font, wide letters wider than narrow ones", async () => {
	const width = (await textWidth(bar))!;
	expect(width("WWWWWWWWWW", 12)).toBeGreaterThan(110);
	expect(width("iiiiiiiiii", 12)).toBeLessThan(35);
	expect(width("Jan & Feb <x>", 12)).toBeGreaterThan(width("Jan", 12));
});

it("turns a reply's charts into pictures, and into text when they cannot be drawn", async () => {
	const bengali = { ...bar, title: "বিক্রি" };
	const reply = await replyWithCharts(`Here:\n\n${block(bar)}\n\nAnd:\n\n${block(bengali)}`);
	expect(reply.text).toBe("Here:\n\n[Chart: Sales]\n\nAnd:\n\nবিক্রি\nJan: 3\nFeb: 5");
	expect(reply.images).toMatchObject([{ name: "chart-1.png", alt: "Sales", fallback: "Sales\nJan: 3\nFeb: 5" }]);
	expect(await replyWithCharts("No charts here.")).toEqual({ text: "No charts here.", images: [] });
	expect((await replyWithCharts(`Here:\n\n${block(bar)}\n\nDone.`, false)).text).toBe("Here:\n\nDone.");
});

let server: Server | undefined;
afterEach(async () => {
	await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
	server = undefined;
});

it("uploads a chart to Slack in its three steps, and posts the data when the app may not upload", async () => {
	const calls: string[] = [];
	let allowed = true;
	server = createServer((request, response) => {
		const chunks: Buffer[] = [];
		request.on("data", (chunk: Buffer) => chunks.push(chunk));
		request.on("end", () => {
			const body = Buffer.concat(chunks);
			const path = request.url ?? "";
			const json = (value: unknown) =>
				response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(value));
			calls.push(`${path.replace("/api/", "")} ${path === "/up/1" ? `<${body.length} bytes>` : body.toString()}`);
			if (path === "/api/chat.postMessage") return json({ ok: true, ts: "1.1" });
			if (path === "/api/files.getUploadURLExternal")
				return json(
					allowed ? { ok: true, upload_url: `${origin}/up/1`, file_id: "F1" } : { ok: false, error: "missing_scope" },
				);
			if (path === "/up/1") return response.end("OK");
			if (path === "/api/files.completeUploadExternal") return json({ ok: true });
			response.writeHead(404).end();
		});
	});
	await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
	const origin = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
	const { sender } = slack({
		apiUrl: `${origin}/api`,
		sessionSecret: "unused",
		appOrigin: "https://bots.example",
		token: async () => "xoxb-test",
	});
	const link = {
		channel: "slack" as const,
		externalChat: "T1:D42",
		accountId: "acct",
		botId: "b",
		mode: "direct" as const,
	};
	const image = { name: "chart-1.png", png: new Uint8Array(1234), alt: "Sales", fallback: "Sales\nJan: 3" };
	expect(await sender.send(link, { text: "[Chart: Sales]", images: [image] })).toEqual({ ok: true, messageId: "1.1" });
	expect(calls).toEqual([
		'chat.postMessage {"channel":"D42","text":"[Chart: Sales]"}',
		"files.getUploadURLExternal filename=chart-1.png&length=1234",
		"/up/1 <1234 bytes>",
		'files.completeUploadExternal {"files":[{"id":"F1","title":"Sales"}],"channel_id":"D42"}',
	]);
	calls.length = 0;
	allowed = false;
	await sender.send(link, { text: "", images: [image] });
	expect(calls).toEqual([
		"files.getUploadURLExternal filename=chart-1.png&length=1234",
		'chat.postMessage {"channel":"D42","text":"Sales\\nJan: 3"}',
	]);
});
