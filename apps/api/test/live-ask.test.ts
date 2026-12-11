import type { Entry } from "@bots/protocol";
import { describe, expect, it } from "vitest";
import { repliesAfter } from "../src/live-ask.ts";

const message = (id: string, role: "user" | "assistant", text: string): Entry => ({ kind: "message", id, role, text, createdAt: 0 });

describe("a live call's answer", () => {
	it("is the bot's replies after the first owner message that was not there before the call asked", () => {
		const entries = [
			message("1", "user", "What's on my plate today?"),
			message("2", "assistant", "Yesterday's answer."),
			message("3", "user", "What's on my plate today?"),
			message("4", "assistant", "You have two meetings today."),
			message("5", "assistant", " "),
			message("6", "assistant", "The first is at ten."),
		];
		expect(repliesAfter(entries, new Set(["1", "2"]))).toEqual(["You have two meetings today.", "The first is at ten."]);
	});

	it("is nothing when the asked words never reached the conversation", () => {
		expect(repliesAfter([message("1", "user", "hi"), message("2", "assistant", "hello")], new Set(["1", "2"]))).toEqual([]);
	});
});
