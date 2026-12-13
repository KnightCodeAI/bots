import { fauxAssistantMessage, isRetryableAssistantError } from "@knightcode/ai";
import { describe, expect, it } from "vitest";
import { guardModelReply, reasoningGuard } from "../src/threads/model-reply.ts";

describe("model reply fixups", () => {
	it("retries an empty reply through the retryable flag", () => {
		const message = fauxAssistantMessage("  ", { stopReason: "stop" });
		guardModelReply(message);
		expect(message).toMatchObject({ stopReason: "error", retryable: true });
		expect(isRetryableAssistantError(message)).toBe(true);
	});

	it("leaves an empty reply alone while the owner is asked", () => {
		const message = fauxAssistantMessage("", { stopReason: "stop" });
		guardModelReply(message, true);
		expect(message.stopReason).toBe("stop");
		expect(message.retryable).toBeUndefined();
	});

	it("retries once without unreadable reasoning through the retryable flag", () => {
		const guard = reasoningGuard();
		const errorMessage = "invalid signature in thinking block";
		const first = fauxAssistantMessage("", { stopReason: "error", errorMessage });
		guard.response(first);
		expect(first.retryable).toBe(true);
		expect(isRetryableAssistantError(first)).toBe(true);
		const second = fauxAssistantMessage("", { stopReason: "error", errorMessage });
		guard.response(second);
		expect(isRetryableAssistantError(second)).toBe(false);
	});
});
