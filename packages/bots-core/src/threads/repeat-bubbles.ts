// Adapted from dusk bot (https://github.com/DuskBotAI/duskbot), server/repeat-bubbles.ts, used with its maintainer's
// permission; see THIRD-PARTY-NOTICES.md. Copyright 2026 dusk bot.
// A bot that says the same line again (a resumed or carried-on turn restating itself) shows it once: the chat drops a
// message the same bot already said, word for word, in the last ten minutes, when the owner has not written since.
// Someone asking again gets the answer again, and in a group another bot saying the same words is not a repeat. Only
// the chat's view changes; the bot's own history keeps every message.
import type { Entry } from "@knightcode/bots-protocol";

export const REPEAT_WINDOW_MS = 10 * 60_000;

/** Text compared without case, punctuation or spacing. */
const plain = (text: string) =>
	text
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim();

type Message = Extract<Entry, { kind: "message" }>;

/** Whether `message` repeats a line the same bot said among the first `count` of `entries` since the owner last wrote. */
export function repeatedLine(entries: readonly Entry[], count: number, message: Message): boolean {
	const said = plain(message.text);
	// A message with files (a voice note, a picture) is never a repeat.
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

/** The chat's entries with each repeated line left out. */
export function withoutRepeatedLines(entries: readonly Entry[]): Entry[] {
	return entries.filter(
		(entry, index) =>
			entry.kind !== "message" ||
			entry.role !== "assistant" ||
			entry.streaming === true ||
			!repeatedLine(entries, index, entry),
	);
}
