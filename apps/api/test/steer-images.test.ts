import { testServerUrl } from "@heygofer/db/testing";
import type { FileRef } from "@heygofer/protocol";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { accountWithBot, type ApiHarness, openApiHarness, socketTicket, uiSocket } from "./support/api-harness.ts";

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe.skipIf(!testServerUrl)("pictures sent while the bot works", () => {
	let harness: ApiHarness;
	let base: string;

	beforeAll(async () => {
		harness = await openApiHarness();
		base = (await harness.start({ idleMs: 30_000, vision: true })).base;
	}, 120_000);

	afterAll(async () => {
		await harness?.close();
	});

	const control = (path: string, body?: unknown) =>
		fetch(`${harness.models.url.replace(/\/v1$/, "")}${path}`, body === undefined ? undefined : { method: "POST", body: JSON.stringify(body) });

	it("reach the model at the bot's next step, with the words sent beside them", async () => {
		const { client, bot } = await accountWithBot(base, "Looker");
		const photo = (await (await client.post("/api/files", { name: "rash.png", mime: "image/png", kind: "attachment", botId: bot.id, data: PNG })).json()) as FileRef;
		await harness.models.script({
			forBot: { Looker: [{ tool: "set_status", args: { status: "Reading the notes" }, delayMs: 3_000 }, "That looks like a mild rash."] },
		});
		const socket = await uiSocket(base, await socketTicket(client));
		socket.send({ type: "subscribe", botId: bot.id });
		await expect.poll(() => socket.view(bot.id), { timeout: 10_000 }).toBeDefined();
		socket.send({ type: "submit", botId: bot.id, text: "Summarise my notes", requestId: "r-notes" });
		await expect.poll(() => socket.view(bot.id)?.running, { timeout: 10_000 }).toBe(true);
		socket.send({ type: "submit", botId: bot.id, text: "Also, what is this?", requestId: "r-photo", attachments: [photo.id] });
		await expect.poll(() => socket.messages(bot.id).at(-1), { timeout: 30_000 }).toBe("assistant: That looks like a mild rash.");
		const { requests } = (await (await control("/__requests")).json()) as { requests: { bot?: string; recent: string; images: number }[] };
		const mine = requests.filter((request) => request.bot === "Looker");
		expect(mine.map((request) => request.images)).toEqual([0, 1]);
		expect(mine[1]!.recent).toContain("Also, what is this?");
		socket.ws.close();
	}, 60_000);
});
