// What the bot remembers of the page in its browser. A browser step answers with only what changed on the page the bot
// last read, and refs not shown are "as before". Once the conversation is compacted, the page it read is gone from its
// context, so a list of changes would point at refs it can no longer see: the next browser result is the whole page.
import type { ComputerAccess } from "./browser-tools.ts";

/** Bots whose conversation was compacted since their browser last showed them the whole page. */
const forgotten = new Set<string>();

/** The opening of the user message that carries a compaction's summary. */
const SUMMARY_OPENING = "The conversation history before this point was compacted";

/** The summary a request's messages open with, as a key that changes with each compaction; undefined when none. */
export function compactionKey(messages: readonly { role: string; content?: unknown }[]): string | undefined {
	for (const message of messages) {
		if (message.role !== "user") continue;
		const text =
			typeof message.content === "string"
				? message.content
				: Array.isArray(message.content)
					? (message.content as { type?: string; text?: string }[])
							.filter((block) => block.type === "text")
							.map((block) => block.text ?? "")
							.join("")
					: "";
		return text.startsWith(SUMMARY_OPENING) ? text.slice(0, 2_000) : undefined;
	}
	return undefined;
}

/** The bot's conversation was compacted: its next browser result is the whole page. */
export function forgetPageOf(botId: string): void {
	forgotten.add(botId);
}

/** `computer` with a step's changes replaced by the whole page when the bot's context no longer holds the page. */
export function rememberingComputer(computer: ComputerAccess, botId: string): ComputerAccess {
	return {
		...computer,
		browser: async (request) => {
			const result = await computer.browser(request);
			if (!forgotten.has(botId) || result.error) return result;
			forgotten.delete(botId);
			if (!result.snapshot?.startsWith("Changes on the page")) return result;
			const whole = await computer.browser({ action: "snapshot" });
			// What the step did (where it pointed, a dialog, a download) stays; only the page's text is the whole of it.
			if (whole.error || whole.snapshot === undefined) return result;
			const { more: _more, ...step } = result;
			return { ...step, snapshot: whole.snapshot, ...(whole.more ? { more: whole.more } : {}) };
		},
	};
}
