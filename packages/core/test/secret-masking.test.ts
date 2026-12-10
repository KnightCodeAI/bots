// The owner's saved secret values are masked in every tool result the bot reads and in its own words.
import type { AssistantMessage } from "@knightcode/ai";
import { expect, it } from "vitest";
import { maskedResult, maskResponse } from "../src/agent/agent.ts";

it("masks a saved value a command printed, in plain and encoded forms, and leaves other results as they are", () => {
	const secrets = ["deploy-key-98765"];
	const printed = maskedResult(
		{ output: [{ type: "text", text: `T_DEPLOY=deploy-key-98765\n${btoa("deploy-key-98765")}` }] },
		secrets,
	);
	expect(printed.output).toEqual([{ type: "text", text: "T_DEPLOY=[secret removed]\n[secret removed]" }]);
	const plain = { output: [{ type: "text", text: "nothing here" }] };
	expect(maskedResult(plain, secrets)).toBe(plain);
	expect(maskedResult(plain, [])).toBe(plain);
});

it("masks a saved value in the bot's words and reasoning", () => {
	const message = {
		role: "assistant",
		content: [
			{ type: "thinking", thinking: "The token is deploy-key-98765." },
			{ type: "text", text: "It holds deploy-key-98765." },
		],
	} as unknown as AssistantMessage;
	maskResponse(message, ["deploy-key-98765"]);
	expect(message.content).toEqual([
		{ type: "thinking", thinking: "The token is [secret removed]." },
		{ type: "text", text: "It holds [secret removed]." },
	]);
});
