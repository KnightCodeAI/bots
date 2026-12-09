// A site's "checking your browser" page usually clears by itself in a few seconds. Before the bot hears of it, the page
// is looked at again every few seconds for up to 45, with one reload at 20, so most checks never reach the owner. A
// CAPTCHA on an ordinary page is a person's to answer at once. A site that refuses the bot outright (a block page, a
// 403) is reloaded once and, if it stays, told to the bot as blocked. Nothing here answers a check: it only looks and reloads.
import type { BrowserRequest, BrowserResult } from "./browser-tools.ts";

/** How long a check is waited out, when it is reloaded once, and how often it is looked at. */
export const CHECK_WAIT_MS = 45_000;
export const CHECK_RELOAD_MS = 20_000;
export const CHECK_LOOK_MS = 3_000;
/** A block does not clear by waiting: one reload and a short look, in case it was a passing rate limit. */
export const BLOCK_WAIT_MS = 9_000;

/** A check that works by itself (a Cloudflare interstitial, "checking your browser"), as the page reports it. */
const SELF_CLEARING = /Cloudflare check|prove a person is there/;

/** Whether `result` shows a check that may clear by itself. */
export const clearsByItself = (result: BrowserResult) => SELF_CLEARING.test(result.challenge ?? "");

/**
 * The page once its check cleared, or the last look at it while it stayed (with how long it was waited out). Results
 * without a self-clearing check come back as they are.
 */
export async function waitOutCheck(
	browser: (request: BrowserRequest) => Promise<BrowserResult>,
	first: BrowserResult,
	clock: { now(): number; sleep(ms: number): Promise<void> } = {
		now: Date.now,
		sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
	},
): Promise<BrowserResult> {
	if (first.blocked) return waitOutBlock(browser, first, clock);
	if (!clearsByItself(first)) return first;
	const start = clock.now();
	let last = first;
	let reloaded = false;
	while (clock.now() - start < CHECK_WAIT_MS) {
		await clock.sleep(CHECK_LOOK_MS);
		const reload = !reloaded && clock.now() - start >= CHECK_RELOAD_MS && last.url;
		if (reload) reloaded = true;
		const look = await browser(reload ? { action: "navigate", url: last.url! } : { action: "snapshot" }).catch(
			() => undefined,
		);
		if (!look || look.error) continue;
		if (!look.challenge) return look;
		last = look;
		// A person's check appeared (a CAPTCHA the interstitial turned into): waiting longer will not clear it.
		if (!clearsByItself(look)) return look;
	}
	return { ...last, challenge: `${last.challenge} It did not clear by itself in ${CHECK_WAIT_MS / 1000} seconds.` };
}

/** A blocked page reloaded once after a moment and looked at briefly; it comes back as the page once the block is gone. */
async function waitOutBlock(
	browser: (request: BrowserRequest) => Promise<BrowserResult>,
	first: BrowserResult,
	clock: { now(): number; sleep(ms: number): Promise<void> },
): Promise<BrowserResult> {
	const start = clock.now();
	let last = first;
	let reloaded = false;
	while (clock.now() - start < BLOCK_WAIT_MS) {
		await clock.sleep(CHECK_LOOK_MS);
		const reload = !reloaded && last.url;
		if (reload) reloaded = true;
		const look = await browser(reload ? { action: "navigate", url: last.url! } : { action: "snapshot" }).catch(
			() => undefined,
		);
		if (!look || look.error) continue;
		if (!look.blocked) return look;
		last = look;
	}
	return { ...last, blocked: `${last.blocked} It stayed after a reload.` };
}
