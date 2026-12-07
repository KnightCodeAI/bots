// A voice call takes turns: the owner's turn ends after quiet, is heard, sent, and the answer read aloud before the
// microphone opens again. Muting, hanging up and a microphone that cannot open each stop it the right way.
import { describe, expect, it } from "vitest";
import { answerAfter, type CallDeps, CallSession } from "../src/chat/voice/call.ts";
import type { Recording } from "../src/chat/voice/recorder.ts";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A microphone whose turns the test ends; each turn "hears" the next clip. */
function fakeCall(clips: (Uint8Array | undefined)[]) {
	const turns: { end: () => void; cancelled: boolean }[] = [];
	const said: string[] = [];
	const asked: string[] = [];
	let hushed = 0;
	let finishSaying = () => {};
	const deps: CallDeps = {
		listen: async () => {
			let end = () => {};
			const ended = new Promise<void>((resolve) => (end = resolve));
			const turn = { end, cancelled: false };
			turns.push(turn);
			const clip = clips.shift();
			return {
				levels: () => () => {},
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
});
