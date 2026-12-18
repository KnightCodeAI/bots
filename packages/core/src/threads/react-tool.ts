import { defineTool, type EntryRecord, type ToolRegistration, UserEntry } from "@knightcode/durable";
import { obj, str } from "@knightcode/schema";
import { messageSource } from "./live-view.ts";
import { ROUTINE_RUN_ENTRY } from "./routine-runs.ts";

const say = (value: string, isError = false) => ({
	output: [{ type: "text" as const, text: value }],
	...(isError ? { isError } : {}),
});

const textOf = (content: unknown): string =>
	typeof content === "string"
		? content
		: Array.isArray(content)
			? (content as { type?: string; text?: string }[])
					.filter((block) => block.type === "text")
					.map((block) => block.text ?? "")
					.join("\n")
			: "";

export function oneEmoji(value: string): boolean {
	const graphemes = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value.trim())];
	return graphemes.length === 1 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(value);
}

export function latestOwnerEntry(newestFirst: readonly EntryRecord[]): string | undefined {
	for (const item of newestFirst) {
		if (item.kind === ROUTINE_RUN_ENTRY) return undefined;
		if (item.kind !== UserEntry.kind) continue;
		const source = messageSource(textOf((item.model?.[0] as { content?: unknown } | undefined)?.content));
		if (source !== "note") return source === "owner" ? String(item.id) : undefined;
	}
	return undefined;
}

export function reactTool(
	react: (conversationId: string, emoji: string) => Promise<"reacted" | "nothing" | "unseen">,
): ToolRegistration {
	return defineTool({
		name: "react",
		description:
			"React to the owner's latest message with one emoji (❤️ thanks, 👍 ok or FYI, 😂 a joke). If that is all it needs, reply exactly PASS.",
		parameters: obj({ emoji: str() }),
		execute: async ({ emoji }, api) => {
			if (!oneEmoji(emoji)) return say("Give exactly one emoji.", true);
			const done = await react(String(api.conversationId), emoji.trim());
			if (done === "nothing") return say("There is no message from the owner here to react to.", true);
			if (done === "unseen")
				return say(
					`Reacted ${emoji.trim()} in the app, but their chat app could not show it, so reply in a few words instead of PASS.`,
				);
			return say(`Reacted ${emoji.trim()} to their message.`);
		},
	}) as ToolRegistration;
}
