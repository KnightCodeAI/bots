import type { Entry } from "@heygofer/protocol";
import { describe, expect, it } from "vitest";
import { repliesTo } from "../src/live-ask.ts";

const message = (id: string, role: "user" | "assistant", text: string): Entry => ({ kind: "message", id, role, text, createdAt: 0 });

describe("a live call's answer", () => {
	const entries = [
		message("1", "user", "What's on my plate today?"),
		message("2", "assistant", "Yesterday's answer."),
		message("3", "user", "Also, is the report done?"),
		message("4", "user", "What's on my plate today?"),
		message("5", "assistant", "Checking your calendar."),
		message("6", "assistant", " "),
		message("7", "assistant", "You have two meetings today."),
		message("8", "assistant", "The report is done."),
	];

	it("is the bot's messages from the call's own input to that input's answer, not a chat turn around it", () => {
		expect(repliesTo(entries, { entry: "4", answer: "7" })).toEqual(["Checking your calendar.", "You have two meetings today."]);
	});

	it("is nothing when the input went unanswered or its entries are not in the conversation", () => {
		expect(repliesTo(entries, { entry: "4" })).toEqual([]);
		expect(repliesTo(entries, {})).toEqual([]);
		expect(repliesTo(entries, { entry: "9", answer: "7" })).toEqual([]);
	});
});
