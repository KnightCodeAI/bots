import { type EntryRecord, UserEntry } from "@knightcode/durable";
import { describe, expect, it } from "vitest";
import { addReaction, toggleReaction } from "../src/threads/reactions.ts";
import { latestOwnerEntry, oneEmoji } from "../src/threads/react-tool.ts";

const user = (id: string, text: string) =>
	({ id, kind: UserEntry.kind, model: [{ role: "user", content: text }] }) as unknown as EntryRecord;
const bot = (id: string) => ({ id, kind: "assistant", model: [] }) as unknown as EntryRecord;

describe("a bot's reaction", () => {
	it("takes exactly one emoji", () => {
		expect(oneEmoji("❤️")).toBe(true);
		expect(oneEmoji("👍🏽")).toBe(true);
		expect(oneEmoji("👍👍")).toBe(false);
		expect(oneEmoji("ok")).toBe(false);
		expect(oneEmoji("")).toBe(false);
	});

	it("lands on the owner's latest message, skipping the bot's own and host notes", () => {
		expect(latestOwnerEntry([bot("3"), user("2", "thanks!"), user("1", "book it")])).toBe("2");
		expect(latestOwnerEntry([bot("1")])).toBeUndefined();
	});

	it("is added once beside the owner's own reactions", () => {
		const owner = { "7": [{ emoji: "👍", count: 1, mine: true }] };
		const once = addReaction(owner, "7", "❤️");
		expect(once["7"]).toEqual([
			{ emoji: "👍", count: 1, mine: true },
			{ emoji: "❤️", count: 1, mine: false },
		]);
		expect(addReaction(once, "7", "❤️")).toBe(once);
	});

	it("counts beside the owner's same emoji and outlives the owner taking theirs back", () => {
		const both = addReaction({ "7": [{ emoji: "👍", count: 1, mine: true }] }, "7", "👍");
		expect(both["7"]).toEqual([{ emoji: "👍", count: 2, mine: true }]);
		expect(addReaction(both, "7", "👍")).toBe(both);
		expect(toggleReaction(both, "7", "👍")["7"]).toEqual([{ emoji: "👍", count: 1, mine: false }]);
	});
});
