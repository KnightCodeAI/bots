// The "/" menu's built-in commands, beside the bot's own skills: /setup sets the bot up again, and /learn has it keep
// what is worth reusing from the chat. Each goes to the bot as the owner's words, in full. After dusk bot's built-in
// slash commands (https://github.com/DuskBotAI/duskbot), used with its maintainer's permission.

export interface BuiltInCommand {
	name: "setup" | "learn";
	/** One line in the "/" menu. */
	detail: string;
}

export const BUILT_IN_COMMANDS: readonly BuiltInCommand[] = [
	{ name: "setup", detail: "Set this bot up again for what you need now" },
	{ name: "learn", detail: "Keep what's worth reusing from this chat" },
];

/** The words a built-in command sends, or undefined when `text` is not one. */
export function commandWords(text: string): string | undefined {
	const match = /^\/(setup|learn)(?:\s+([\s\S]*))?$/i.exec(text.trim());
	if (!match) return undefined;
	const rest = match[2]?.trim();
	if (match[1]!.toLowerCase() === "setup")
		return rest
			? `Set yourself up again for this: ${rest}. Update your purpose and instructions to fit, and tell me in a line what changed.`
			: "Let's set you up again. Ask me in one short question what you should mainly help me with, then update your purpose and instructions to fit my answer.";
	return rest
		? `Learn this and keep it for next time: ${rest}. Save it as a note, or as a skill if it is a way of doing something, and tell me in a line what you kept.`
		: "Look back over this chat and keep what is worth reusing: facts about me as notes, and steps that worked as a skill you can run again. Tell me in a line what you kept.";
}
