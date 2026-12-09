import { describe, expect, it } from "vitest";
import { keyVerdict } from "../src/vault/providers.ts";

describe("what a provider's answer to a new key means", () => {
	it("tells a wrong key, an account without credit and a busy provider apart", () => {
		const cases: [string, ReturnType<typeof keyVerdict>][] = [
			["401 Incorrect API key provided: sk-proj-****0000.", "wrong_key"],
			['401 {"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}', "wrong_key"],
			["API key not valid. Please pass a valid API key.", "wrong_key"],
			["403 Forbidden", "wrong_key"],
			// OpenAI answers a used-up quota with 429: it is the account, not a busy model.
			["429 You exceeded your current quota, please check your plan and billing details.", "no_credit"],
			[
				'400 {"error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}',
				"no_credit",
			],
			["402 Insufficient credits. Add more using https://openrouter.ai/settings/credits", "no_credit"],
			["429 Rate limit reached for requests", "busy"],
			["529 Overloaded", "busy"],
			["fetch failed", "unchecked"],
			["404 The model `gpt-x` does not exist", "unchecked"],
		];
		for (const [message, verdict] of cases) expect(keyVerdict(message), message).toBe(verdict);
	});
});
