import type { BrowserRequest, BrowserResult } from "./browser-tools.ts";

export const CHECK_WAIT_MS = 45_000;
export const CHECK_RELOAD_MS = 20_000;
export const CHECK_LOOK_MS = 3_000;
export const BLOCK_WAIT_MS = 9_000;

const SELF_CLEARING = /Cloudflare check|prove a person is there/;

export const clearsByItself = (result: BrowserResult) => SELF_CLEARING.test(result.challenge ?? "");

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
		if (!clearsByItself(look)) return look;
	}
	return { ...last, challenge: `${last.challenge} It did not clear by itself in ${CHECK_WAIT_MS / 1000} seconds.` };
}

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
