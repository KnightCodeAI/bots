import type { RunInputSettled } from "@heygofer/adapters";
import { viewOfFrames } from "@heygofer/core/threads";
import { type Fanout, framesSince, type Signal, topics } from "@heygofer/db";
import type { Entry } from "@heygofer/protocol";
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
	let settle!: (settled: RunInputSettled) => void;
	const settled = new Promise<RunInputSettled>((resolve) => (settle = resolve));
	const stop = deps.fanout.subscribe(topics.runInput(requestId), (signal: Signal) =>
		settle(signal.detail ? (JSON.parse(signal.detail) as RunInputSettled) : {}),
	);
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		if (!(await deps.submit(accountId, botId, text, requestId)))
			throw new Error("The bot did not take it: it is paused, or a usage cap is reached.");
		const ended = await Promise.race([
			settled,
			new Promise<undefined>((resolve) => (timer = setTimeout(() => resolve(undefined), LIVE_ASK_MAX_MS))),
		]);
		if (!ended) return undefined;
		const said = repliesTo(viewOfFrames(await framesSince(deps.pool, accountId, botId, undefined)).entries, ended);
		return said.length ? said.join("\n\n") : undefined;
	} finally {
		stop();
		clearTimeout(timer);
	}
}

export function repliesTo(entries: readonly Entry[], settled: RunInputSettled): string[] {
	const from = entries.findIndex((entry) => entry.id === settled.entry);
	const to = entries.findIndex((entry) => entry.id === settled.answer);
	if (from < 0 || to < from) return [];
	return entries
		.slice(from + 1, to + 1)
		.flatMap((entry) => (entry.kind === "message" && entry.role === "assistant" && entry.text.trim() ? [entry.text] : []));
}
