import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { whatsapp } from "../src/providers/messaging/whatsapp/index.ts";

let server: Server | undefined;
afterEach(() => new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve())));

async function graph(uploads: boolean) {
	const sent: Record<string, unknown>[] = [];
	const uploaded: string[] = [];
	server = createServer((request, response) => {
		const chunks: Buffer[] = [];
		request.on("data", (chunk: Buffer) => chunks.push(chunk));
		request.on("end", () => {
			const raw = Buffer.concat(chunks).toString("latin1");
			const json = (status: number, body: unknown) =>
				response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
			if (request.url === "/graph/15550001/media") {
				uploaded.push(/name="type"\r\n\r\n([^\r]+)/.exec(raw)?.[1] ?? "");
				return uploads ? json(200, { id: `media-${uploaded.length}` }) : json(500, {});
			}
			sent.push(JSON.parse(raw) as Record<string, unknown>);
			json(200, { messages: [{ id: `wamid.${sent.length}` }] });
		});
	});
	await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
	const app = whatsapp({
		accessToken: "wa-token",
		phoneNumberId: "15550001",
		appSecret: "unused",
		verifyToken: "unused",
		apiUrl: `http://127.0.0.1:${(server.address() as { port: number }).port}/graph`,
	});
	return { app, sent, uploaded };
}

const link = {
	channel: "whatsapp" as const,
	externalChat: "15551234",
	accountId: "acct",
	botId: "b",
	mode: "direct" as const,
};
const chart = {
	name: "Sales.png",
	png: new Uint8Array([137, 80, 78, 71]),
	alt: "Sales by month",
	fallback: "Sales: Jan 3, Feb 5",
};

describe("a picture sent to WhatsApp", () => {
	it("is uploaded and sent as an image with its description", async () => {
		const { app, sent, uploaded } = await graph(true);
		expect(await app.sender.send(link, { text: "Here it is.", images: [chart] })).toEqual({
			ok: true,
			messageId: "wamid.1",
		});
		expect(uploaded).toEqual(["image/png"]);
		expect(sent.map((body) => body.type)).toEqual(["text", "image"]);
		expect(sent[1]).toMatchObject({ to: "15551234", image: { id: "media-1", caption: "Sales by month" } });
	});

	it("goes as its text when the upload fails", async () => {
		const { app, sent } = await graph(false);
		expect((await app.sender.send(link, { text: "", images: [chart] })).ok).toBe(true);
		expect(sent).toEqual([expect.objectContaining({ type: "text", text: { body: "Sales: Jan 3, Feb 5" } })]);
	});
});
