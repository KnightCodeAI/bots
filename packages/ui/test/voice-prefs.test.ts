import { expect, it } from "vitest";

it("rewrites a voice saved as a bare OpenAI name to openai:<name> once, and reads every voice by its service", async () => {
	const saved = new Map([
		[
			"kb-voice-prefs",
			JSON.stringify({
				"*": { voice: "marin" },
				b1: { voice: "elevenlabs:abc", speed: 1.25 },
				b2: { voice: "system:Samantha" },
			}),
		],
	]);
	globalThis.localStorage = {
		getItem: (key: string) => saved.get(key) ?? null,
		setItem: (key: string, value: string) => void saved.set(key, value),
	} as Storage;
	const { voiceSource } = await import("../src/framework/voice-prefs.ts");
	expect(voiceSource("*")).toEqual({ kind: "service", provider: "openai", voice: "marin" });
	expect(JSON.parse(saved.get("kb-voice-prefs")!)).toEqual({
		"*": { voice: "openai:marin" },
		b1: { voice: "elevenlabs:abc", speed: 1.25 },
		b2: { voice: "system:Samantha" },
	});
	expect(voiceSource("b1")).toEqual({ kind: "service", provider: "elevenlabs", voice: "abc", speed: 1.25 });
	expect(voiceSource("b2")).toEqual({ kind: "system", name: "Samantha", rate: 1 });
});
