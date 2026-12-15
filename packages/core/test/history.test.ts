import type { ConversationView } from "@heygofer/protocol";
import { expect, it } from "vitest";
import { sinceCleared } from "../src/threads/index.ts";

const message = (id: string, createdAt: number) =>
	({ kind: "message", id, role: "user", text: id, createdAt }) as ConversationView["entries"][number];

const view: ConversationView = {
	entries: [message("before", 1_000), message("at", 2_000), message("after", 3_000)],
	running: false,
	hasEarlier: true,
};

it("keeps only what the chat said from its clear on, with nothing earlier to load", () => {
	expect(sinceCleared(view, 2_000)).toEqual({
		entries: [message("at", 2_000), message("after", 3_000)],
		running: false,
		hasEarlier: false,
	});
});

it("leaves a chat that was never cleared, or nothing before the clear, as it is", () => {
	expect(sinceCleared(view, undefined)).toBe(view);
	expect(sinceCleared(view, 500)).toBe(view);
});
