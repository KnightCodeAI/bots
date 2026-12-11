import { expect, it } from "vitest";
import { pickOnPlan } from "../src/vault/providers.ts";

const refusing = (refused: Record<string, string>) => async (id: string) => refused[id];

it("keeps the preferred model when the sign-in's plan runs it", async () => {
	expect(await pickOnPlan(["gpt-6.1-sol", "gpt-6-luna"], refusing({}))).toBe("gpt-6.1-sol");
});

it("falls to the next model the plan runs when the preferred one is not on it", async () => {
	const notOnFree = "Codex error: The 'gpt-6.1-sol' model is not supported when using Codex with a ChatGPT account.";
	const picked = await pickOnPlan(
		["gpt-6.1-sol", "gpt-6.1-terra", "gpt-6-luna"],
		refusing({ "gpt-6.1-sol": notOnFree, "gpt-6.1-terra": notOnFree }),
	);
	expect(picked).toBe("gpt-6-luna");
});

it("keeps the preferred model when a check fails for another reason, or none of the tried models run", async () => {
	expect(await pickOnPlan(["a", "b"], refusing({ a: "fetch failed: ECONNRESET" }))).toBe("a");
	const notSupported = "model not supported";
	expect(
		await pickOnPlan(
			["a", "b", "c", "d", "e"],
			refusing({ a: notSupported, b: notSupported, c: notSupported, d: notSupported }),
		),
	).toBe("a");
});
