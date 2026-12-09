// Quick updates: an ack once real work is under way, a line on what the owner will get past fifteen seconds, and
// milestones on a long job; never once the bot spoke itself, and never for small talk. A writer's stock or rambling
// line becomes a short ack from the rotation.
import { describe, expect, it } from "vitest";
import { talkText } from "../src/bots/talking.ts";
import { cleanBeat, dueBeat, generalAck, GENERAL_ACKS, repeats } from "../src/threads/quick-updates.ts";

const base = {
	elapsedMs: 0,
	quietMs: 0,
	working: false,
	botSpoke: false,
	sent: [] as const,
	ask: "Compare the three gym plans",
};

describe("when a quick update goes out", () => {
	it("acks once work is under way, then says what is coming past 15 seconds, then milestones", () => {
		expect(dueBeat({ ...base, elapsedMs: 3_000, working: true })).toBeUndefined();
		expect(dueBeat({ ...base, elapsedMs: 4_000, working: true })).toBe("ack");
		expect(dueBeat({ ...base, elapsedMs: 6_000 })).toBe("ack");
		expect(dueBeat({ ...base, elapsedMs: 16_000, working: true, sent: ["ack"] })).toBe("plan");
		// An ack that named the goal is not followed by a second line saying it again.
		expect(dueBeat({ ...base, elapsedMs: 16_000, working: true, sent: ["ack"], ackSaidGoal: true })).toBeUndefined();
		expect(dueBeat({ ...base, elapsedMs: 90_000, quietMs: 61_000, working: true, sent: ["ack", "plan"] })).toBe(
			"milestone",
		);
		expect(
			dueBeat({ ...base, elapsedMs: 90_000, quietMs: 30_000, working: true, sent: ["ack", "plan"] }),
		).toBeUndefined();
	});

	it("never once the bot spoke itself, and never for small talk", () => {
		expect(dueBeat({ ...base, elapsedMs: 10_000, working: true, botSpoke: true })).toBeUndefined();
		expect(dueBeat({ ...base, elapsedMs: 20_000, working: true, botSpoke: true, sent: ["ack"] })).toBeUndefined();
		expect(dueBeat({ ...base, ask: "thanks!", elapsedMs: 10_000, working: true })).toBeUndefined();
	});
});

describe("the writer's line", () => {
	it("keeps a specific ack, swaps a stock or long one for the rotation, and drops a declined or questioning one", () => {
		expect(cleanBeat("ack", "I'll compare the three plans")).toBe("I'll compare the three plans");
		expect(cleanBeat("ack", "On it")).toBe("GENERAL");
		expect(cleanBeat("ack", "GENERAL")).toBe("GENERAL");
		expect(cleanBeat("plan", "SKIP")).toBeUndefined();
		expect(cleanBeat("plan", "Want a table?")).toBeUndefined();
		expect(cleanBeat("plan", "A short table of price, contract length and classes")).toBe(
			"A short table of price, contract length and classes",
		);
		expect(generalAck([GENERAL_ACKS[0]])).toBe(GENERAL_ACKS[1]);
	});
});

describe("how bots text", () => {
	it("says no help-desk phrases, the chosen style, and who sends the quick updates", () => {
		const text = talkText({ style: "casual", quickUpdates: true });
		expect(text).toContain("never a help desk");
		expect(text).toContain("relaxed, quick, a little playful");
		expect(text).toContain("the app sends a short ack in your name");
		expect(talkText()).toContain("clear, competent, neutral");
		expect(talkText({ quickUpdates: false })).not.toContain("Quick updates");
	});

	it("drops a line that says again what was already said", () => {
		const said = ["I'll keep reusable personal notes and repeatable skills, then report what I saved"];
		expect(repeats("I'll keep reusable notes and skills, then report what I saved", said)).toBe(true);
		expect(repeats("A short table of price, contract length and classes", said)).toBe(false);
	});
});
