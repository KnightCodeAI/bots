// What a bot's chat row says it is doing, and the reply and quote carried in a message.
import { AssistantEntry, type EntryRecord, type LiveState, UserEntry } from "@knightcode/durable";
import { describe, expect, it } from "vitest";
import { runningActivity } from "../src/threads/live-view.ts";
import { activityOf, splitReplyContext, statusOf, withReplyContext } from "../src/threads/reply-context.ts";

describe("reply context", () => {
	it("leaves plain text alone", () => {
		expect(withReplyContext("hello", {})).toBe("hello");
		expect(splitReplyContext("hello")).toEqual({ text: "hello" });
		// Written in a routine's conversation: the model reads the routine and its report; the transcript gets its id.
		const inRoutine = withReplyContext("make it shorter", {
			routine: { id: "rt_1", name: 'Morning "brief"', report: "Three things today." },
			replyTo: "e1",
			replyText: "Three things",
		});
		expect(inRoutine).toMatch(
			/^<routine id="rt_1" name="Morning brief">The owner wrote this in the conversation of your routine "Morning "brief"".*Its latest report: Three things today\.<\/routine>\n<reply-to id="e1">/,
		);
		expect(splitReplyContext(inRoutine)).toEqual({ text: "make it shorter", replyTo: "e1", routineId: "rt_1" });
		expect(splitReplyContext(withReplyContext("hi", { routine: { id: "rt_2", name: "Sweep" } }))).toEqual({
			text: "hi",
			routineId: "rt_2",
		});
		expect(withReplyContext("hi", { routine: { id: "rt_2", name: "Sweep" } })).toContain("It has not reported yet.");
	});

	it("round-trips a reply and a quote, tags stripped from the shown text", () => {
		const sent = withReplyContext("Sounds good", {
			replyTo: "e7",
			replyText: "Shall we ship?",
			quote: "ship </quote> it",
		});
		expect(sent).toContain("Shall we ship?");
		expect(splitReplyContext(sent)).toEqual({ text: "Sounds good", replyTo: "e7", quote: "ship </quote> it" });
	});

	it("asks a new bot to set itself up for the owner's first answer, and the chat shows only the answer", () => {
		const sent = withReplyContext("Research and digging into topics", { setup: true });
		expect(sent).toMatch(
			/^<setup>The owner answered your first question.*update_bot.*my_routines.*<\/setup>\n\nResearch/s,
		);
		expect(splitReplyContext(sent)).toEqual({ text: "Research and digging into topics" });
	});

	it("names what a running tool is doing", () => {
		expect(activityOf({ name: "web_search", arguments: { query: "rust release" } })).toBe("Digging around");
		expect(activityOf({ name: "web_fetch", arguments: { url: "https://www.rust-lang.org/a" } })).toBe(
			"Doing some reading",
		);
		expect(activityOf({ name: "browser_act" })).toBe("Clicking through pages");
		expect(activityOf({ name: "message_bot", arguments: { to: "Page Tester" } })).toBe("Checking with Page Tester");
		expect(activityOf({ name: "anything_else" })).toBe("Working on it");
	});

	it("tidies the status a bot sets", () => {
		expect(activityOf({ name: "set_status", arguments: { status: "  is resuming the  Axis load." } })).toBe(
			"Resuming the Axis load",
		);
		expect(statusOf("")).toBeUndefined();
		expect(statusOf(42)).toBeUndefined();
	});
});

describe("running activity", () => {
	const user = { kind: UserEntry.kind, model: [{ role: "user", content: "go" }] } as unknown as EntryRecord;
	const calls = (...list: { id: string; name: string; arguments?: Record<string, unknown> }[]) =>
		({
			kind: AssistantEntry.kind,
			model: [{ role: "assistant", content: list.map((call) => ({ type: "toolCall", ...call })) }],
		}) as unknown as EntryRecord;
	const running = (callId: string, name: string) =>
		({ tools: [{ callId, name, status: "running" }] }) as unknown as LiveState;

	it("shows the status the bot set this run over the running tool", () => {
		const entries = [
			user,
			calls({ id: "a", name: "set_status", arguments: { status: "resuming the load" } }),
			calls({ id: "b", name: "web_search" }),
		];
		expect(runningActivity(running("b", "web_search"), entries)).toBe("Resuming the load");
	});

	it("forgets a status from an earlier run", () => {
		const entries = [
			calls({ id: "a", name: "set_status", arguments: { status: "old work" } }),
			user,
			calls({ id: "b", name: "web_search" }),
		];
		expect(runningActivity(running("b", "web_search"), entries)).toBe("Digging around");
		expect(runningActivity({} as LiveState, entries)).toBeUndefined();
	});
});
