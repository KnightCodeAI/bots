// The recorder's pure parts: when a call's turn ends, which frames make the clip, and the WAV they become.
import { describe, expect, it } from "vitest";
import {
	clipToBase64,
	createClip,
	createEndpointer,
	encodeWav,
	micProblem,
	rms,
} from "../src/features/chat/voice/recorder.ts";

const LOUD = 0.2;
const QUIET = 0.001;
const frame = (value: number) => new Float32Array(4).fill(value);

describe("recorder", () => {
	it("measures loudness", () => {
		expect(rms(frame(0.5))).toBeCloseTo(0.5);
		expect(rms(new Float32Array(0))).toBe(0);
	});

	it("ends a call's turn after quiet that follows speech, and never before anyone spoke", () => {
		const hear = createEndpointer(300, 100);
		expect(hear(QUIET)).toBe("waiting");
		expect(hear(QUIET)).toBe("waiting");
		expect(hear(QUIET)).toBe("waiting");
		hear(LOUD);
		hear(LOUD);
		expect(hear(LOUD)).toBe("speaking");
		expect(hear(QUIET)).toBe("speaking");
		expect(hear(QUIET)).toBe("speaking");
		expect(hear(QUIET)).toBe("done");
	});

	it("lets dictation run until finished, however long the quiet", () => {
		const hear = createEndpointer(undefined, 100);
		for (let i = 0; i < 3; i += 1) hear(LOUD);
		for (let i = 0; i < 100; i += 1) expect(hear(QUIET)).toBe("speaking");
	});

	it("keeps a short lead before speech and a short tail after it, and nothing when nobody spoke", () => {
		const silent = createClip(100);
		for (let i = 0; i < 20; i += 1) silent.push(frame(QUIET), QUIET, "waiting");
		expect(silent.frames()).toEqual([]);

		const clip = createClip(100);
		const hear = createEndpointer(undefined, 100);
		const levels = [...Array<number>(20).fill(QUIET), LOUD, LOUD, LOUD, LOUD, ...Array<number>(20).fill(QUIET)];
		for (const level of levels) clip.push(frame(level), level, hear(level));
		// 4 lead frames plus the 3 that confirm speech, the 4 loud ones, and 4 of tail.
		const kept = clip.frames();
		expect(kept.filter((f) => f[0] === Math.fround(LOUD))).toHaveLength(4);
		expect(kept.length).toBeLessThan(levels.length);
		expect(kept.at(-1)?.[0]).toBe(Math.fround(QUIET));
	});

	it("writes a 16 kHz mono 16-bit WAV", () => {
		const wav = encodeWav([frame(1), frame(-1)]);
		const view = new DataView(wav.buffer);
		expect(new TextDecoder().decode(wav.subarray(0, 4))).toBe("RIFF");
		expect(view.getUint32(24, true)).toBe(16_000);
		expect(view.getUint16(22, true)).toBe(1);
		expect(view.getUint32(40, true)).toBe(16);
		expect(view.getInt16(44, true)).toBe(0x7fff);
		expect(view.getInt16(44 + 8, true)).toBe(-0x8000);
		expect(atob(clipToBase64(wav)).length).toBe(wav.length);
	});

	it("says why the microphone could not be opened", () => {
		expect(micProblem({ name: "NotAllowedError" })).toMatch(/blocked/);
		expect(micProblem({ name: "NotFoundError" })).toMatch(/No microphone/);
		expect(micProblem(new Error("x"))).toMatch(/could not be opened/);
	});
});
