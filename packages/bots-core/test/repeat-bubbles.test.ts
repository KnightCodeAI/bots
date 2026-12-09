// A line the bot says again, word for word, within ten minutes and with no word from the owner between, shows once.
import type { Entry } from "@knightcode/bots-protocol";
import { describe, expect, it } from "vitest";
import { withoutRepeatedLines } from "../src/threads/repeat-bubbles.ts";

const minute = 60_000;
let id = 0;
const bot = (text: string, at: number, extra: Partial<Extract<Entry, { kind: "message" }>> = {}): Entry => ({
	kind: "message",
	id: `m${++id}`,
	role: "assistant",
	text,
	createdAt: at,
	...extra,
});
const owner = (text: string, at: number): Entry => ({
	kind: "message",
	id: `u${++id}`,
	role: "user",
	text,
	createdAt: at,
});
const texts = (entries: Entry[]) => entries.map((entry) => (entry.kind === "message" ? entry.text : entry.kind));

describe("repeated lines", () => {
	it("drops the same line said again, ignoring case and punctuation, with other rows between", () => {
		const entries = [
			owner("Check the build", 0),
			bot("On it: checking the build now.", 1 * minute),
			{ kind: "event", id: "e1", text: "Changed the routine", createdAt: 2 * minute } as Entry,
			bot("on it, checking the build now", 3 * minute),
			bot("The build passed.", 4 * minute),
		];
		expect(texts(withoutRepeatedLines(entries))).toEqual([
			"Check the build",
			"On it: checking the build now.",
			"event",
			"The build passed.",
		]);
	});

	it("keeps it when the owner wrote since, after ten minutes, from another bot, in another routine, or with files", () => {
		const entries = [
			bot("Done.", 0),
			owner("And the other one?", 1 * minute),
			bot("Done.", 2 * minute),
			bot("Done.", 13 * minute),
			bot("Done.", 14 * minute, { botId: "b2" }),
			bot("Done.", 15 * minute, { routineId: "rt_1" }),
			bot("Here it is.", 16 * minute),
			bot("Here it is.", 17 * minute, {
				attachments: [{ id: "f1", name: "Voice note.mp3", mime: "audio/mpeg", size: 10 }] as never,
			}),
		];
		expect(withoutRepeatedLines(entries)).toHaveLength(entries.length);
	});

	it("never hides a reply still streaming", () => {
		const entries = [bot("Working on it.", 0), bot("Working on it.", 1 * minute, { streaming: true })];
		expect(withoutRepeatedLines(entries)).toHaveLength(2);
	});
});
