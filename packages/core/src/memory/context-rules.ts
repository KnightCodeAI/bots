import type { Message } from "@knightcode/ai";
import type { ConversationId } from "@knightcode/durable";

const KEEP_RECENT = 30;
const CACHE_WARM_MS = 5 * 60_000;
const FULL_MESSAGES = KEEP_RECENT * 4;
const FULL_CHARACTERS = 200_000;
const TEXT_LIMIT = 2_000;
const TEXT_KEEP = 1_000;
const RESULT_LIMIT = 600;
const RESULT_KEEP = 400;
const NOTE = "\n…(shortened; read_history has the rest)";

const shorten = (text: string, limit: number, keep: number) =>
	text.length > limit ? `${text.slice(0, keep)}${NOTE}` : text;

function shortenBefore(messages: readonly Message[], cut: number): readonly Message[] {
	let changed = false;
	const out = messages.map((message, index) => {
		if (index >= cut || message.role === "system") return message;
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

const characters = (messages: readonly Message[]) =>
	messages.reduce(
		(total, message) =>
			total + (typeof message.content === "string" ? message.content.length : JSON.stringify(message.content).length),
		0,
	);

const messageKey = (message: Message) =>
	`${message.role}:${message.timestamp}:${message.role === "toolResult" ? message.toolCallId : ""}`;

export function oldMessageShortener(keep = KEEP_RECENT, warmMs = CACHE_WARM_MS) {
	const cuts = new Map<ConversationId, { key: string; usedAt: number }>();
	return (conversationId: ConversationId, messages: readonly Message[], now: number): readonly Message[] => {
		for (const [id, cut] of cuts) if (now - cut.usedAt >= warmMs) cuts.delete(id);
		const kept = cuts.get(conversationId);
		const found = kept ? messages.findIndex((message) => messageKey(message) === kept.key) : -1;
		const fits =
			found >= 0 && messages.length - found <= FULL_MESSAGES && characters(messages.slice(found)) <= FULL_CHARACTERS;
		const cut = fits ? found : Math.max(0, messages.length - keep);
		const first = messages[cut];
		if (first) cuts.set(conversationId, { key: messageKey(first), usedAt: now });
		return shortenBefore(messages, cut);
	};
}
