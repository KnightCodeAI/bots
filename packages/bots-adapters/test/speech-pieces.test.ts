// A text longer than a speech service takes in one request is said in parts: each within the limit, cut at a sentence
// (or else a space) where one is near, with nothing lost.
import { expect, it } from "vitest";
import { pieces } from "../src/voice/providers.ts";

it("cuts a long text at sentences, each part within the limit, and keeps every word", () => {
	const sentence = "The quick brown fox jumps over the lazy dog. ";
	const text = sentence.repeat(100).trim();
	const parts = pieces(text, 2_000);
	expect(parts.length).toBeGreaterThan(1);
	for (const part of parts) {
		expect(part.length).toBeLessThanOrEqual(2_000);
		expect(part.endsWith(".")).toBe(true);
	}
	expect(parts.join(" ")).toBe(text);
});

it("keeps a short text whole, and cuts a text with no breaks at the limit", () => {
	expect(pieces("Hello there.", 2_000)).toEqual(["Hello there."]);
	const solid = "x".repeat(4_500);
	expect(pieces(solid, 2_000).map((part) => part.length)).toEqual([2_000, 2_000, 500]);
});
