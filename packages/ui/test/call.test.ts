// A voice call takes turns: the owner's turn ends after quiet, is heard, sent, and the answer read aloud before the
// microphone opens again. Muting, hanging up and a microphone that cannot open each stop it the right way.
import { describe, expect, it } from "vitest";
import { answerAfter, type CallDeps, CallSession } from "../src/features/chat/voice/call.ts";
import type { Recording } from "../src/features/chat/voice/recorder.ts";
import { spokenDecision, TURN_QUIET_MS, turnQuietMs } from "../src/features/chat/voice/turns.ts";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A microphone whose turns the test ends; each turn "hears" the next clip. */
function fakeCall(clips: (Uint8Array | undefined)[]) {
	const turns: { end: () => void; cancelled: boolean; level: (value: number) => void }[] = [];
	const said: string[] = [];
	const asked: string[] = [];
	let hushed = 0;
	let finishSaying = () => {};
	const deps: CallDeps = {
		listen: async () => {
			let end = () => {};
			const ended = new Promise<void>((resolve) => (end = resolve));
			const listeners = new Set<(level: number) => void>();
			const turn = {
				end,
				cancelled: false,
				level: (value: number) => listeners.forEach((listener) => listener(value)),
			};
			turns.push(turn);
			const clip = clips.shift();
			return {
				levels: (listener) => {
					listeners.add(listener);
					return () => listeners.delete(listener);
				},
				finish: async () => clip,
				cancel: () => (turn.cancelled = true),
				ended,
			} satisfies Recording;
		},
		hear: async (clip) => new TextDecoder().decode(clip),
		ask: async (words) => {
			asked.push(words);
			return `You said ${words}`;
		},
		say: (answer) =>
			new Promise<void>((resolve) => {
				said.push(answer);
				finishSaying = resolve;
			}),
		hush: () => {
			hushed += 1;
			finishSaying();
		},
	};
	return { deps, turns, said, asked, hushed: () => hushed, finishSaying: () => finishSaying() };
}

const words = (text: string) => new TextEncoder().encode(text);

describe("voice call", () => {
	it("takes turns: hears the owner, asks the bot, reads the answer, then listens again", async () => {
		const call = fakeCall([words("Book the dentist"), undefined, words("Thanks")]);
		const session = new CallSession(call.deps);
		void session.run();
		await settle();
		expect(session.state.phase).toBe("listening");
		call.turns[0]!.end();
		await settle();
		expect(call.asked).toEqual(["Book the dentist"]);
		expect(session.state).toMatchObject({ phase: "speaking", heard: "Book the dentist" });
		expect(call.said).toEqual(["You said Book the dentist"]);
		// The microphone stays closed while the bot speaks.
		expect(call.turns).toHaveLength(1);
		call.finishSaying();
		await settle();
		expect(session.state.phase).toBe("listening");
		// A turn where nobody spoke is not sent.
		call.turns[1]!.end();
		await settle();
		expect(call.asked).toHaveLength(1);
		expect(call.turns).toHaveLength(3);
		session.hangUp();
		expect(session.state.phase).toBe("ended");
		expect(call.turns[2]!.cancelled).toBe(true);
	});

	it("cuts the bot short when interrupted, and drops a turn when muted", async () => {
		const call = fakeCall([words("Hello"), words("Muted words")]);
		const session = new CallSession(call.deps);
		void session.run();
		await settle();
		call.turns[0]!.end();
		await settle();
		expect(session.state.phase).toBe("speaking");
		session.interrupt();
		await settle();
		expect(call.hushed()).toBe(1);
		expect(session.state.phase).toBe("listening");
		session.mute(true);
		await settle();
		expect(call.turns[1]!.cancelled).toBe(true);
		expect(call.asked).toEqual(["Hello"]);
		expect(session.state).toMatchObject({ phase: "listening", muted: true });
		session.mute(false);
		await settle();
		expect(call.turns).toHaveLength(3);
		session.hangUp();
	});

	it("says why when the microphone cannot open", async () => {
		const session = new CallSession({
			...fakeCall([]).deps,
			listen: async () => {
				throw Object.assign(new Error("denied"), { name: "NotAllowedError" });
			},
		});
		await session.run();
		expect(session.state).toMatchObject({ phase: "error", problem: expect.stringMatching(/blocked/) });
	});

	it("takes the bot's answer once it is complete", () => {
		const before = new Set(["u1"]);
		const user = { kind: "message", id: "u1", role: "user", text: "Hi" };
		const streaming = { kind: "message", id: "a1", role: "assistant", text: "Hel", streaming: true };
		expect(answerAfter([user, streaming], before, true, true).done).toBe(false);
		const answered = { kind: "message", id: "a1", role: "assistant", text: "Hello there." };
		expect(answerAfter([user, answered], before, false, false)).toEqual({ done: true, text: "Hello there." });
		// Worked and finished with nothing to say (a card, say): done, with no words.
		expect(answerAfter([user, { kind: "card", id: "c1" }], before, false, true)).toEqual({ done: true, text: "" });
		// Not yet started: not done.
		expect(answerAfter([user], before, false, false).done).toBe(false);
	});

	it("lets the owner talk over the bot: a voice that lasts cuts it short and becomes their turn", async () => {
		const call = fakeCall([words("Book the dentist"), words("Actually, Friday"), undefined]);
		const session = new CallSession({ ...call.deps, bargeIn: { level: 0.04, ms: 160 } });
		void session.run();
		await settle();
		call.turns[0]!.end();
		await settle();
		expect(session.state.phase).toBe("speaking");
		// While the bot speaks, the microphone listens.
		expect(call.turns).toHaveLength(2);
		await new Promise((resolve) => setTimeout(resolve, 320));
		// A short noise does not cut in; a voice past 160 ms does.
		call.turns[1]!.level(0.2);
		call.turns[1]!.level(0.01);
		expect(call.hushed()).toBe(0);
		for (let frame = 0; frame < 3; frame++) call.turns[1]!.level(0.2);
		await settle();
		expect(call.hushed()).toBe(1);
		// The voice that cut in is the next turn.
		call.turns[1]!.end();
		await settle();
		expect(call.asked).toEqual(["Book the dentist", "Actually, Friday"]);
		expect(session.counts.turns).toBe(2);
		session.hangUp();
	});

	it("reads an approval out and answers it only on a clear yes or no", async () => {
		const decided: string[] = [];
		let pending: { id: string; title: string } | undefined = { id: "ap1", title: "Send an email to Sam" };
		const call = fakeCall([words("Email Sam"), words("hmm, maybe"), words("Yes, go ahead"), undefined]);
		const session = new CallSession({
			...call.deps,
			name: "Pepper",
			pendingApproval: () => {
				const next = pending;
				pending = undefined;
				return next;
			},
			decide: async (id, decision) => void decided.push(`${id}:${decision}`),
			awaitAnswer: async () => "Sent.",
		});
		void session.run();
		await settle();
		call.turns[0]!.end();
		await settle();
		call.finishSaying();
		await settle();
		expect(call.said.at(-1)).toBe("Pepper would like to send an email to Sam. Should it? Say yes or no.");
		call.finishSaying();
		await settle();
		call.turns[1]!.end();
		await settle();
		await settle();
		// Unclear: asked once more.
		expect(call.said.at(-1)).toBe("I need a clear yes or no. Should it?");
		expect(decided).toEqual([]);
		call.finishSaying();
		await settle();
		call.turns[2]!.end();
		await settle();
		await settle();
		expect(call.said.at(-1)).toBe("Okay.");
		call.finishSaying();
		await settle();
		await settle();
		expect(decided).toEqual(["ap1:allow"]);
		expect(call.said.at(-1)).toBe("Sent.");
		expect(session.counts).toEqual({ turns: 1, approvals: 1 });
		session.hangUp();
	});
});

describe("reading the owner's words", () => {
	it("ends a turn by how finished the words sound", () => {
		expect(turnQuietMs(undefined, 900)).toBe(900);
		expect(turnQuietMs("What time is it?", 900)).toBe(TURN_QUIET_MS.asked);
		expect(turnQuietMs("Book the dentist for Friday.", 900)).toBe(TURN_QUIET_MS.sentence);
		expect(turnQuietMs("Book the dentist and", 900)).toBe(TURN_QUIET_MS.unfinished);
		expect(turnQuietMs("Here's the plan.", 900)).toBe(TURN_QUIET_MS.unfinished);
		expect(turnQuietMs("book the dentist", 900)).toBe(TURN_QUIET_MS.open);
	});

	it("takes only a clear yes or no", () => {
		expect(spokenDecision("Yes please.")).toBe("allow");
		expect(spokenDecision("Um, go ahead")).toBe("allow");
		expect(spokenDecision("No, don't.")).toBe("deny");
		expect(spokenDecision("Yes, no, wait")).toBeUndefined();
		expect(spokenDecision("What is it sending?")).toBeUndefined();
		expect(spokenDecision("")).toBeUndefined();
	});
});
