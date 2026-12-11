import { viewOfFrames } from "@bots/core/threads";
import { type Fanout, framesSince, topics } from "@bots/db";
import type { Entry } from "@bots/protocol";
import type pg from "pg";

export const LIVE_ASK_MAX_MS = 10 * 60_000;

export interface LiveAskDeps {
	pool: pg.Pool;
	fanout: Pick<Fanout, "subscribe">;
	submit(accountId: string, botId: string, text: string, requestId: string): Promise<boolean>;
}

export async function askDuringCall(
	deps: LiveAskDeps,
	accountId: string,
	botId: string,
	text: string,
): Promise<string | undefined> {
	const requestId = `live-${crypto.randomUUID()}`;
	let settle!: () => void;
	const settled = new Promise<void>((resolve) => (settle = resolve));
	const stop = deps.fanout.subscribe(topics.runInput(requestId), () => settle());
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		const before = new Set(viewOfFrames(await framesSince(deps.pool, accountId, botId, undefined)).entries.map((entry) => entry.id));
		if (!(await deps.submit(accountId, botId, text, requestId)))
			throw new Error("The bot did not take it: it is paused, or a usage cap is reached.");
		const ended = await Promise.race([
			settled.then(() => true),
			new Promise<false>((resolve) => (timer = setTimeout(() => resolve(false), LIVE_ASK_MAX_MS))),
		]);
		if (!ended) return undefined;
		const entries = viewOfFrames(await framesSince(deps.pool, accountId, botId, undefined)).entries;
		const said = repliesAfter(entries, before);
		return said.length ? said.join("\n\n") : undefined;
	} finally {
		stop();
		clearTimeout(timer);
	}
}

export function repliesAfter(entries: readonly Entry[], before: ReadonlySet<string>): string[] {
	const mine = entries.findIndex((entry) => !before.has(entry.id) && entry.kind === "message" && entry.role === "user");
	if (mine < 0) return [];
	return entries
		.slice(mine + 1)
		.flatMap((entry) => (entry.kind === "message" && entry.role === "assistant" && entry.text.trim() ? [entry.text] : []));
}
