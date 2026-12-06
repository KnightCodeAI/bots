// A routine's conversation inside its bot's chat: which entries are its, the chat without them, a run's reply count,
// and whose work the bot is doing.
import type { ConversationView, Entry } from "@knightcode/bots-protocol";
import { describe, expect, it } from "vitest";
import {
	answeringInRoutine,
	busyInRoutine,
	chatOnly,
	repliesAfter,
	routineEntries,
	runOfLastAnswer,
} from "../src/routines/conversation.ts";

const brief = { id: "rt_brief", name: "Morning brief" };
const run = (id: string, at: number, extra: Partial<Extract<Entry, { kind: "routine-run" }>> = {}): Entry => ({
	kind: "routine-run",
	id,
	createdAt: at,
	routineId: brief.id,
	name: brief.name,
	source: "schedule",
	title: "Ran on its schedule",
	prompt: "Brief me.",
	status: "done",
	messages: [{ id: `${id}-a`, text: "Three things today.", createdAt: at + 1 }],
	...extra,
});
const said = (id: string, at: number, role: "user" | "assistant", routineId?: string): Entry => ({
	kind: "message",
	id,
	role,
	text: id,
	createdAt: at,
	...(routineId ? { routineId } : {}),
});

describe("a routine's conversation", () => {
	const entries: Entry[] = [
		said("hello", 1, "user"),
		run("run1", 10),
		said("shorter", 20, "user", brief.id),
		said("short", 21, "assistant", brief.id),
		said("other", 30, "user"),
		run("run2", 40),
		run("old", 5, { routineId: undefined }),
	];

	it("holds the routine's runs (an old one by its name) and what was said in it, and the chat leaves those messages out", () => {
		expect(routineEntries(entries, [], brief).map((entry) => entry.id)).toEqual([
			"old",
			"run1",
			"shorter",
			"short",
			"run2",
		]);
		expect(chatOnly(entries).map((entry) => entry.id)).toEqual(["hello", "run1", "other", "run2", "old"]);
	});

	it("merges runs read from history with the live chat, each once, the live copy winning", () => {
		const earlier = [run("run0", 2), run("run1", 10, { status: "running", messages: [] })];
		const merged = routineEntries(entries, earlier, brief);
		expect(merged.map((entry) => entry.id)).toEqual(["run0", "old", "run1", "shorter", "short", "run2"]);
		expect(merged.find((entry) => entry.id === "run1")).toMatchObject({ status: "done" });
	});

	it("counts a run's replies up to that routine's next run", () => {
		expect(repliesAfter(entries, "run1")).toBe(2);
		expect(repliesAfter(entries, "run2")).toBe(0);
		expect(repliesAfter(entries, "hello")).toBe(0);
	});

	it("finds a run from its last answer's bubble, not a quiet run's", () => {
		const runs = runOfLastAnswer([run("run1", 10), run("quiet", 50, { status: "quiet" }), run("alongside-r", 60)]);
		expect(runs.get("run1-a")).toBe("run1");
		expect(runs.has("quiet-a")).toBe(false);
		expect(runs.get("alongside-r:alongside-r-a")).toBe("alongside-r");
	});

	it("knows whose work goes on: the routine's run, an answer in its conversation, or the chat's", () => {
		const view = (list: Entry[], running = true): ConversationView => ({ entries: list, running, hasEarlier: false });
		expect(busyInRoutine(view([run("r", 1, { status: "running", messages: [] })]), brief)).toBe(true);
		expect(busyInRoutine(view([said("ask", 1, "user", brief.id)]), brief)).toBe(true);
		expect(busyInRoutine(view([said("ask", 1, "user")]), brief)).toBe(false);
		expect(busyInRoutine(view([said("ask", 1, "user", brief.id)], false), brief)).toBe(false);
		expect(
			answeringInRoutine(view([said("ask", 1, "user", brief.id), said("partial", 2, "assistant", brief.id)])),
		).toBe(true);
		expect(answeringInRoutine(view([said("ask", 1, "user", brief.id), run("r", 2)]))).toBe(false);
		expect(answeringInRoutine(view([said("ask", 1, "user")]))).toBe(false);
	});
});
