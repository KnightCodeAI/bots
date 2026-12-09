import type { Message } from "@knightcode/ai";

export const KEEP_RECENT = 30;
const TEXT_LIMIT = 2_000;
const TEXT_KEEP = 1_000;
const RESULT_LIMIT = 600;
const RESULT_KEEP = 400;
const NOTE = "\n…(shortened; read_history has the rest)";

const shorten = (text: string, limit: number, keep: number) =>
	text.length > limit ? `${text.slice(0, keep)}${NOTE}` : text;

export function shortenOldMessages(messages: readonly Message[], keep = KEEP_RECENT): readonly Message[] {
	if (messages.length <= keep) return messages;
	let changed = false;
	const out = messages.map((message, index) => {
		if (index >= messages.length - keep || message.role === "system") return message;
		const [limit, kept] = message.role === "toolResult" ? [RESULT_LIMIT, RESULT_KEEP] : [TEXT_LIMIT, TEXT_KEEP];
		if (typeof message.content === "string") {
			const content = shorten(message.content, limit, kept);
			if (content === message.content) return message;
			changed = true;
			return { ...message, content } as Message;
		}
		let touched = false;
		const content = (message.content as { type: string; text?: string }[]).map((block) => {
			if (block.type !== "text" || typeof block.text !== "string") return block;
			const text = shorten(block.text, limit, kept);
			if (text === block.text) return block;
			touched = true;
			return { ...block, text };
		});
		if (!touched) return message;
		changed = true;
		return { ...message, content } as Message;
	});
	return changed ? out : messages;
}
