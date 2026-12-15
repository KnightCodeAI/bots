import { expect, it } from "vitest";
import { providerFault } from "../src/attempt.ts";

const turn = (error: string | null) => ({ id: "t", status: error ? "failed" : "succeeded", source: "user", error, background: false });

it("finds a provider failure on a turn or in the chat's failure note, and nothing in an ordinary failure", () => {
	expect(providerFault({ turns: [turn("429 rate limit")], providerFailures: [] })).toBe("429 rate limit");
	expect(
		providerFault({ turns: [turn(null)], providerFailures: ["GPT-5 did not answer (401 invalid api key). The backup models were tried too."] }),
	).toMatch(/401 invalid api key/);
	expect(providerFault({ turns: [turn("failed")], providerFailures: ["The model did not answer (the reply was cut off)."] })).toBeUndefined();
});
