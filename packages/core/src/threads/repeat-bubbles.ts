import type { Entry } from "@heygofer/protocol";

export const REPEAT_WINDOW_MS = 10 * 60_000;

const plain = (text: string) =>
	text
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim();

type Message = Extract<Entry, { kind: "message" }>;

export function repeatedLine(entries: readonly Entry[], count: number, message: Message): boolean {
	const said = plain(message.text);
	if (!said || message.attachments?.length) return false;
	for (let i = count - 1; i >= 0; i--) {
		const earlier = entries[i]!;
		if (earlier.createdAt < message.createdAt - REPEAT_WINDOW_MS) return false;
		if (earlier.kind !== "message") continue;
		if (earlier.role === "user") return false;
		if (earlier.streaming || earlier.botId !== message.botId || earlier.routineId !== message.routineId) continue;
		if (plain(earlier.text) === said) return true;
	}
	return false;
}

export function withoutRepeatedLines(entries: readonly Entry[]): Entry[] {
	return entries.filter(
		(entry, index) =>
			entry.kind !== "message" ||
			entry.role !== "assistant" ||
			entry.streaming === true ||
			!repeatedLine(entries, index, entry),
	);
}
