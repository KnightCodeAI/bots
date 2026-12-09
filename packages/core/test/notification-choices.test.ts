// The owner's notification choices by kind, on top of each bot's own level.
import { expect, it } from "vitest";
import { pushFor } from "../src/inbox/index.ts";

const all = { needsYou: true, replies: true, routines: true, prepared: true, problems: true };
const notice = { botId: "b1", botName: "Echo", kind: "finish" as const, level: "finish" as const };

it("sends a notice whose kind the owner keeps on, and holds back one they turned off", () => {
	expect(pushFor({ ...notice, topic: "routines" }, false, all)?.body).toBe("Finished");
	expect(pushFor({ ...notice, topic: "routines" }, false, { ...all, routines: false })).toBeUndefined();
	expect(pushFor({ ...notice, topic: "replies" }, false, { ...all, routines: false })).toBeDefined();
});

it("reads a notice without a kind as a reply or a need of the owner's, as before", () => {
	expect(pushFor(notice, false, { ...all, replies: false })).toBeUndefined();
	expect(pushFor({ ...notice, kind: "input", level: "input" }, false, { ...all, replies: false })).toBeDefined();
	expect(pushFor({ ...notice, kind: "input", level: "input" }, false, { ...all, needsYou: false })).toBeUndefined();
});

it("still follows the bot's own level first", () => {
	expect(pushFor({ ...notice, level: "never", topic: "replies" }, false, all)).toBeUndefined();
	expect(pushFor({ ...notice, level: "input", topic: "replies" }, false, all)).toBeUndefined();
});
