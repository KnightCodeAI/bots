// The last step of a purchase, against a real Postgres (skipped without BOTS_TEST_DATABASE_URL), the fake model and the
// fake computer's checkout page: the bot's click on "Place your order" is refused until the owner confirms the order on
// confirm_purchase's card, and once they do, the bot is told and the same click goes through.
import { CHECKOUT_SITE, FakeComputerProvider } from "@knightcode/bots-adapters/testing";
import { grantCredits } from "@knightcode/bots-core/billing";
import { scopedDatabase } from "@knightcode/bots-db";
import { testServerUrl } from "@knightcode/bots-db/testing";
import type { Approval } from "@knightcode/bots-protocol";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { accountWithBot, type ApiHarness, openApiHarness, socketTicket, uiSocket } from "./support/api-harness.ts";

describe.skipIf(!testServerUrl)("a purchase's last step", () => {
	let harness: ApiHarness;
	let front = "";
	let pool: pg.Pool;
	const fakes = new Map<string, FakeComputerProvider>();
	const fakeOf = (computer: string) => {
		const fake = fakes.get(computer) ?? new FakeComputerProvider();
		fakes.set(computer, fake);
		return fake;
	};

	beforeAll(async () => {
		harness = await openApiHarness();
		front = (await harness.start({ idleMs: 30_000, computerProvider: fakeOf })).base;
		pool = new pg.Pool({ connectionString: harness.database.runtimeUrl, max: 2 });
	}, 180_000);

	afterAll(async () => {
		await pool?.end();
		await harness?.close();
	});

	const models = () => harness.models.url.replace(/\/v1$/, "");
	const script = (body: unknown) => fetch(`${models()}/__script`, { method: "POST", body: JSON.stringify(body) });
	const requests = async (bot: string) =>
		((await (await fetch(`${models()}/__requests`)).json()) as { requests: { bot?: string; tool?: string; user: string }[] }).requests.filter(
			(request) => request.bot === bot,
		);

	it("refuses to place an order until the owner confirms it, then places it", async () => {
		const { client, accountId, bot } = await accountWithBot(front, "Shopper");
		await scopedDatabase(pool).account(accountId, (sql) => grantCredits(sql, accountId, 1_000, `grant-${crypto.randomUUID()}`));
		await script({
			forBot: {
				Shopper: [
					{ tool: "browser_navigate", args: { url: `https://${CHECKOUT_SITE}/checkout` } },
					{ tool: "browser_act", args: { ref: "32", do: "click" } },
					{ tool: "tool_search", args: { query: "confirm_purchase" } },
					{ tool: "confirm_purchase", args: { site: CHECKOUT_SITE, item: "1 desk lamp", total: "$23.40" } },
					// Woken by the owner's answer.
					{ tool: "browser_act", args: { ref: "32", do: "click" } },
					"Placed: one desk lamp for $23.40.",
				],
			},
		});
		const socket = await uiSocket(front, await socketTicket(client));
		socket.send({ type: "subscribe", botId: bot.id });
		await expect.poll(() => socket.view(bot.id), { timeout: 10_000 }).toBeDefined();
		socket.send({ type: "submit", botId: bot.id, text: `order the desk lamp in my cart on ${CHECKOUT_SITE}`, requestId: "r-order" });

		// The click was refused and nothing reached the page; the owner has a card for the order.
		const pending = async () =>
			((await (await client.post("/api/approvals", { botId: bot.id })).json()) as { approvals: Approval[] }).approvals.filter(
				(approval) => approval.state === "pending" && approval.action.tool === "browser.purchase",
			);
		await expect.poll(async () => (await pending()).length, { timeout: 40_000 }).toBe(1);
		const refused = (await requests("Shopper")).map((request) => request.tool ?? "").find((text) => text.startsWith("Not done:"));
		expect(refused).toMatch(/^Not done: clicking "Place your order" looks like the last step of a purchase/);
		const fake = [...fakes.values()].find((machine) => machine.browserRequests.length > 0)!;
		expect(fake.checkoutActs).toEqual([]);
		const [card] = await pending();
		expect(card!.action.title).toBe(`Place the order on ${CHECKOUT_SITE}: 1 desk lamp, $23.40`);

		// Confirmed: the bot is told, and its click goes through.
		expect(((await (await client.post(`/api/approvals/${card!.id}`, { decision: "allow" })).json()) as { result: string }).result).toBe("ok");
		await expect.poll(() => socket.messages(bot.id).at(-1), { timeout: 40_000 }).toBe("assistant: Placed: one desk lamp for $23.40.");
		expect(fake.checkoutActs).toEqual([{ do: "click", ref: "32" }]);
		expect((await requests("Shopper")).some((request) => request.user.includes("The owner confirmed"))).toBe(true);
		socket.ws.close();
	}, 120_000);
});
