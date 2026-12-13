import type { AssistantMessage } from "@knightcode/ai";

export const ASKED_OWNER = "Asked. End your turn now; the owner's answer arrives as your next message.";

export const APPROVAL_WAITING =
	"Waiting for the owner's approval: a card shows them this action. Carry on with other work if there is any (do not try this action another way); otherwise end your turn without a reply.";

export function askedOwner(messages: readonly { role: string; content?: unknown }[]): boolean {
	for (let index = messages.length - 1; index >= 0; index--) {
		const message = messages[index]!;
		if (message.role === "user") return false;
		if (message.role !== "toolResult") continue;
		const blocks = Array.isArray(message.content) ? (message.content as { type?: string; text?: string }[]) : [];
		if (
			blocks.some(
				(block) =>
					block.type === "text" && (block.text?.includes(ASKED_OWNER) || block.text?.includes(APPROVAL_WAITING)),
			)
		)
			return true;
	}
	return false;
}

export function guardModelReply(message: AssistantMessage, waitingForOwner = false): void {
	const seen = new Set<string>();
	for (const block of message.content) {
		if (block.type !== "toolCall") continue;
		if (!block.id || seen.has(block.id)) block.id = `call_${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`;
		seen.add(block.id);
	}
	if (message.stopReason === "stop") {
		const said = message.content.some(
			(block) => (block.type === "text" && block.text.trim() !== "") || block.type === "toolCall",
		);
		if (!said && !waitingForOwner) {
			message.stopReason = "error";
			message.errorMessage = "The model ended without a reply (an empty or thinking-only response)";
			message.retryable = true;
		}
		return;
	}
	if (message.stopReason !== "error" || !message.errorMessage) return;
	if (
		/content[_ -]?filter|content_policy|safety|SAFETY|PROHIBITED_CONTENT|RECITATION|blocked by|moderation/.test(
			message.errorMessage,
		)
	) {
		message.errorMessage = "The provider's content filter blocked this reply";
	} else if (
		/unsupported_country|country, region|region is not supported|location is not supported|not available in your (?:country|region)/i.test(
			message.errorMessage,
		)
	) {
		message.errorMessage = "The provider does not serve this region";
	}
}

const UNREADABLE_REASONING =
	/invalid `?signature`? in `?thinking`? block|bound to a different conversation|invalid_encrypted_content|encrypted content .{0,60}could not be (?:decrypted|verified)/i;
const PLAIN_REASONING = /^reasoning(_content|_text)?$/;

export function reasoningGuard() {
	let leaveOut = false;
	return {
		messages<M extends { role: string; content: unknown }>(messages: readonly M[]): readonly M[] {
			if (!leaveOut) return messages;
			return messages.map((message) => {
				if (message.role !== "assistant" || !Array.isArray(message.content)) return message;
				const blocks = message.content as { type: string; redacted?: boolean; thinkingSignature?: string }[];
				const kept = blocks.filter(
					(block) =>
						block.type !== "thinking" ||
						!(block.redacted || (block.thinkingSignature && !PLAIN_REASONING.test(block.thinkingSignature))),
				);
				return kept.length === blocks.length ? message : { ...message, content: kept };
			});
		},
		response(message: AssistantMessage): void {
			if (message.stopReason === "stop" || message.stopReason === "length") leaveOut = false;
			if (message.stopReason !== "error" || leaveOut || !UNREADABLE_REASONING.test(message.errorMessage ?? "")) return;
			leaveOut = true;
			message.errorMessage =
				"The provider could not read this conversation's earlier reasoning, so the request ended without a reply";
			message.retryable = true;
		},
	};
}
