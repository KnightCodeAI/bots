// Reading replies aloud: one at a time, a new one stops the last, and nothing worth saying plays nothing.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { nowSpeaking, speak, stopSpeaking } from "../src/features/chat/voice/speaker.ts";

class FakeAudio {
	static last: FakeAudio | undefined;
	static fail = false;
	onended: (() => void) | null = null;
	onerror: (() => void) | null = null;
	paused = true;
	readonly src: string;
	constructor(src: string) {
		this.src = src;
		FakeAudio.last = this;
	}
	play() {
		if (FakeAudio.fail) return Promise.reject(new Error("blocked"));
		this.paused = false;
		return Promise.resolve();
	}
	pause() {
		this.paused = true;
	}
}

const MP3 = btoa("ID3 fake");
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("speaker", () => {
	const original = globalThis.Audio;
	beforeEach(() => {
		FakeAudio.fail = false;
		(globalThis as { Audio: unknown }).Audio = FakeAudio;
	});
	afterEach(() => {
		stopSpeaking();
		(globalThis as { Audio: unknown }).Audio = original;
	});

	it("reads one reply to its end", async () => {
		const read = speak("a", async () => MP3);
		expect(nowSpeaking()).toEqual({ id: "a", loading: true });
		await settle();
		expect(nowSpeaking()).toEqual({ id: "a", loading: false });
		FakeAudio.last!.onended!();
		expect(await read).toBe(true);
		expect(nowSpeaking()).toBeUndefined();
	});

	it("stops the last reply when another is read", async () => {
		const first = speak("a", async () => MP3);
		await settle();
		const firstAudio = FakeAudio.last!;
		const second = speak("b", async () => MP3);
		expect(await first).toBe(true);
		expect(firstAudio.paused).toBe(true);
		await settle();
		expect(nowSpeaking()?.id).toBe("b");
		stopSpeaking();
		expect(await second).toBe(true);
	});

	it("plays nothing when nothing is worth saying, and says why it could not play", async () => {
		expect(await speak("a", async () => undefined)).toBe(false);
		expect(nowSpeaking()).toBeUndefined();
		FakeAudio.fail = true;
		await expect(speak("b", async () => MP3)).rejects.toThrow("blocked");
		expect(nowSpeaking()).toBeUndefined();
		await expect(
			speak("c", async () => {
				throw new Error("No key");
			}),
		).rejects.toThrow("No key");
		expect(nowSpeaking()).toBeUndefined();
	});
});
