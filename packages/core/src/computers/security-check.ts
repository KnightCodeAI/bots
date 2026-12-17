import type { BrowserRequest, BrowserResult } from "./browser-tools.ts";

export const CHECK_WAIT_MS = 45_000;
export const CHECK_RELOAD_MS = 20_000;
export const CHECK_LOOK_MS = 3_000;
export const BLOCK_WAIT_MS = 9_000;

const SELF_CLEARING = /Cloudflare check|prove a person is there/;

export const clearsByItself = (result: BrowserResult) => SELF_CLEARING.test(result.challenge ?? "");

function waitMs(
	clock: { sleep(ms: number): Promise<void> } | undefined,
	ms: number,
	signal?: AbortSignal,
): Promise<void> {
	if (signal?.aborted) return Promise.resolve();
	if (clock) {
		if (!signal) return clock.sleep(ms);
		return new Promise<void>((resolve) => {
			const done = () => {
				signal.removeEventListener("abort", done);
				resolve();
			};
			signal.addEventListener("abort", done, { once: true });
			void clock.sleep(ms).then(done, done);
		});
	}
	return new Promise<void>((resolve) => {
		const onAbort = () => {
			clearTimeout(timer);
			resolve();
		};
		const timer = setTimeout(() => {
			signal?.removeEventListener("abort", onAbort);
			resolve();
		}, ms);
		signal?.addEventListener("abort", onAbort, { once: true });
	});
}

export async function waitOutCheck(
	browser: (request: BrowserRequest) => Promise<BrowserResult>,
	first: BrowserResult,
	clock?: { now(): number; sleep(ms: number): Promise<void> },
	signal?: AbortSignal,
): Promise<BrowserResult> {
	if (first.blocked) return waitOutBlock(browser, first, clock, signal);
	if (!clearsByItself(first)) return first;
	const now = clock?.now ?? Date.now;
	const start = now();
	let last = first;
	let reloaded = false;
	while (!signal?.aborted && now() - start < CHECK_WAIT_MS) {
		await waitMs(clock, CHECK_LOOK_MS, signal);
		if (signal?.aborted) return last;
		const reload = !reloaded && now() - start >= CHECK_RELOAD_MS && last.url;
		if (reload) reloaded = true;
		const look = await browser(reload ? { action: "navigate", url: last.url! } : { action: "snapshot" }).catch(
			() => undefined,
		);
		if (signal?.aborted) return last;
		if (!look || look.error) continue;
		if (!look.challenge) return look;
		last = look;
		if (!clearsByItself(look)) return look;
	}
	if (signal?.aborted) return last;
	return { ...last, challenge: `${last.challenge} It did not clear by itself in ${CHECK_WAIT_MS / 1000} seconds.` };
}

async function waitOutBlock(
	browser: (request: BrowserRequest) => Promise<BrowserResult>,
	first: BrowserResult,
	clock: { now(): number; sleep(ms: number): Promise<void> } | undefined,
	signal?: AbortSignal,
): Promise<BrowserResult> {
	const now = clock?.now ?? Date.now;
	const start = now();
	let last = first;
	let reloaded = false;
	while (!signal?.aborted && now() - start < BLOCK_WAIT_MS) {
		await waitMs(clock, CHECK_LOOK_MS, signal);
		if (signal?.aborted) return last;
		const reload = !reloaded && last.url;
		if (reload) reloaded = true;
		const look = await browser(reload ? { action: "navigate", url: last.url! } : { action: "snapshot" }).catch(
			() => undefined,
		);
		if (signal?.aborted) return last;
		if (!look || look.error) continue;
		if (!look.blocked) return look;
		last = look;
	}
	if (signal?.aborted) return last;
	return { ...last, blocked: `${last.blocked} It stayed after a reload.` };
}
