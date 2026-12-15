import type { ConversationView, Entry } from "@heygofer/protocol";
import { afterEach, describe, expect, it, vi } from "vitest";
import { watchQuickUpdates } from "../src/bots/quick-updates.ts";

const message = (id: string, role: "user" | "assistant", text: string): Entry =>
	({ kind: "message", id, role, text, createdAt: 0 }) as Entry;

function watch(entries: Entry[]) {
	let clock = 0;
	const view = { entries, running: true, activity: "Looking things up" } as unknown as ConversationView;
	const write = vi.fn(async () => "GENERAL");
	const post = vi.fn(async (_id: string, _text: string, _at: number) => undefined);
	const stop = watchQuickUpdates({
		name: "Ada",
		view: () => view,
		write,
		post,
		recentAcks: [],
		now: () => clock,
		tickMs: 5,
	});
	return { write, post, stop, advance: (ms: number) => (clock += ms) };
}

describe("quick updates", () => {
	afterEach(() => vi.useRealTimers());

	it("acks the owner's new message, dated right after it so it never sorts below the answer", async () => {
		const run = watch([message("u1", "user", "Compare the three gym plans")]);
		run.advance(7_000);
		await vi.waitFor(() => expect(run.post).toHaveBeenCalledWith(expect.stringMatching(/^beat-/), "One sec", 1));
		run.stop();
	});

	it("says nothing in a run that carries on after the bot answered", async () => {
		const run = watch([message("u1", "user", "B"), message("a1", "assistant", "I'll mainly help with research.")]);
		run.advance(20_000);
		await new Promise((resolve) => setTimeout(resolve, 60));
		expect(run.write).not.toHaveBeenCalled();
		run.stop();
	});
});
