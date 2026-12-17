import { describe, expect, it } from "vitest";
import type { BrowserRequest, BrowserResult } from "../src/computers/browser-tools.ts";
import { CHECK_WAIT_MS, waitOutCheck } from "../src/computers/security-check.ts";

const CLOUDFLARE = "The site shows a Cloudflare check before the page.";
const CAPTCHA = "The page holds a CAPTCHA.";

const setup = (looks: (request: BrowserRequest) => BrowserResult) => {
	let now = 0;
	const requests: BrowserRequest[] = [];
	return {
		requests,
		clock: { now: () => now, sleep: async (ms: number) => void (now += ms) },
		browser: async (request: BrowserRequest) => {
			requests.push(request);
			return looks(request);
		},
		elapsed: () => now,
	};
};

describe("waiting out a site's check", () => {
	it("returns the page once its check clears by itself, without the bot hearing of it", async () => {
		let count = 0;
		const world = setup(() =>
			++count < 3
				? { url: "https://site.example/", challenge: CLOUDFLARE }
				: { url: "https://site.example/", snapshot: "Welcome" },
		);
		const result = await waitOutCheck(
			world.browser,
			{ url: "https://site.example/", challenge: CLOUDFLARE },
			world.clock,
		);
		expect(result).toEqual({ url: "https://site.example/", snapshot: "Welcome" });
		expect(world.requests).toEqual([{ action: "snapshot" }, { action: "snapshot" }, { action: "snapshot" }]);
	});

	it("reloads once at 20 seconds, and says so after 45 when it never cleared", async () => {
		const world = setup(() => ({ url: "https://site.example/", challenge: CLOUDFLARE }));
		const result = await waitOutCheck(
			world.browser,
			{ url: "https://site.example/", challenge: CLOUDFLARE },
			world.clock,
		);
		expect(result.challenge).toBe(`${CLOUDFLARE} It did not clear by itself in 45 seconds.`);
		expect(world.requests.filter((request) => request.action === "navigate")).toEqual([
			{ action: "navigate", url: "https://site.example/" },
		]);
		expect(world.elapsed()).toBeGreaterThanOrEqual(CHECK_WAIT_MS);
	});

	it("hands a CAPTCHA to the owner at once, and stops waiting when the check turns into one", async () => {
		const captcha = setup(() => ({ url: "https://site.example/" }));
		const first = { url: "https://site.example/", challenge: CAPTCHA };
		expect(await waitOutCheck(captcha.browser, first, captcha.clock)).toBe(first);
		expect(captcha.requests).toEqual([]);
		const turns = setup(() => ({ url: "https://site.example/", challenge: CAPTCHA }));
		expect(
			(await waitOutCheck(turns.browser, { url: "https://site.example/", challenge: CLOUDFLARE }, turns.clock))
				.challenge,
		).toBe(CAPTCHA);
		expect(turns.requests).toHaveLength(1);
	});

	it("leaves a page with no check alone", async () => {
		const world = setup(() => ({}));
		const page = { url: "https://site.example/", snapshot: "Hello" };
		expect(await waitOutCheck(world.browser, page, world.clock)).toBe(page);
		expect(world.requests).toEqual([]);
	});

	it("stops waiting immediately when aborted", async () => {
		const stop = new AbortController();
		const requests: BrowserRequest[] = [];
		const first = { url: "https://site.example/", challenge: CLOUDFLARE };
		setTimeout(() => stop.abort(), 20);
		const started = Date.now();
		const result = await waitOutCheck(
			async (request) => {
				requests.push(request);
				return first;
			},
			first,
			undefined,
			stop.signal,
		);
		expect(result).toBe(first);
		expect(requests).toEqual([]);
		expect(Date.now() - started).toBeLessThan(500);
	});
});

describe("a site that blocks the bot", () => {
	const BLOCK = "The site answered 403 (forbidden).";

	it("reloads once and hands the page back when the block was passing", async () => {
		let count = 0;
		const world = setup(() =>
			++count < 2 ? { url: "https://shop.example/", blocked: BLOCK } : { url: "https://shop.example/", snapshot: "Hi" },
		);
		const result = await waitOutCheck(world.browser, { url: "https://shop.example/", blocked: BLOCK }, world.clock);
		expect(result).toEqual({ url: "https://shop.example/", snapshot: "Hi" });
		expect(world.requests[0]).toEqual({ action: "navigate", url: "https://shop.example/" });
	});

	it("says it stayed after a reload, without waiting the 45 seconds a check gets", async () => {
		const world = setup(() => ({ url: "https://shop.example/", blocked: BLOCK }));
		const result = await waitOutCheck(world.browser, { url: "https://shop.example/", blocked: BLOCK }, world.clock);
		expect(result.blocked).toBe(`${BLOCK} It stayed after a reload.`);
		expect(world.requests.filter((request) => request.action === "navigate")).toHaveLength(1);
		expect(world.elapsed()).toBeLessThan(CHECK_WAIT_MS);
	});

	it("tells the bot it is blocked, not to ask the owner, and which other routes to try", async () => {
		const { browserOutput } = await import("../src/computers/browser-tools.ts");
		const output = browserOutput({ url: "https://github.com/x/y", blocked: BLOCK });
		const text = JSON.stringify(output);
		expect(text).toContain(`Blocked: ${BLOCK}`);
		expect(text).toContain("do not ask them to");
		expect(text).toContain("For github.com: use the GitHub connected app");
	});
});
