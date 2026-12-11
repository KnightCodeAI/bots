export type BeatKind = "ack" | "plan" | "milestone";

export const ACK_AFTER_MS = 4_000;
export const ACK_SILENT_MS = 10_000;
export const PLAN_AFTER_MS = 15_000;
export const MILESTONE_QUIET_MS = 60_000;
export const MAX_MILESTONES = 5;

const MAX_WORDS = { ack: 16, plan: 20, milestone: 45 } as const;
const MIN_WORDS = { ack: 1, plan: 3, milestone: 3 } as const;
const ASK_CHARS = 1_500;

export const GENERAL_ACKS = [
	"One sec",
	"Looking now",
	"Checking",
	"Give me a moment",
	"Let me look",
	"Taking a look",
	"Let me check",
	"Just a sec",
	"Hang on",
	"Let me see",
] as const;

const STOCK_ACK =
	/^(?:on it|on it now|one sec(?:ond)?|looking now|got it|sure|sure thing|okay|ok|will do|right away|working on it|checking|let me check|let me look)$/i;
const ABOUT_ITSELF = /\ba (?:brief |short |quick )?confirmation\b|\bmy (?:reply|response|answer)\b/i;
const NOT_WORK =
	/^\s*(?:hi|hey|hello|yo|thanks?|thank you|ok(?:ay)?|cool|nice|great|lol|haha|good (?:morning|night|evening)|bye)\b[\s!.?]*$/i;

export interface BeatState {
	elapsedMs: number;
	quietMs: number;
	working: boolean;
	botSpoke: boolean;
	sent: readonly BeatKind[];
	ackSaidGoal?: boolean;
	ask: string;
}

export function dueBeat(state: BeatState): BeatKind | undefined {
	if (!state.ask.trim() || NOT_WORK.test(state.ask)) return undefined;
	const has = (kind: BeatKind) => state.sent.includes(kind);
	if (!has("ack")) {
		if (state.botSpoke) return undefined;
		if ((state.working && state.elapsedMs >= ACK_AFTER_MS) || state.elapsedMs >= ACK_SILENT_MS) return "ack";
		return undefined;
	}
	if (!has("plan") && !state.ackSaidGoal && !state.botSpoke && state.working && state.elapsedMs >= PLAN_AFTER_MS)
		return "plan";
	const milestones = state.sent.filter((kind) => kind === "milestone").length;
	if (state.working && milestones < MAX_MILESTONES && state.quietMs >= MILESTONE_QUIET_MS) return "milestone";
	return undefined;
}

const RULES = (name: string) =>
	[
		`- Write as ${name}, in the first person, in the language of the owner's message, with normal capitals.`,
		`- Plain, warm and specific. No greeting, no emoji, no exclamation marks, no questions, no apology. Never say what can't be done or that a step failed: that is ${name}'s own reply to make.`,
		"- Never state results, prices, numbers or facts that are not given above. Never promise a time.",
		"- Never name tools, models, files that hold notes, or the app.",
		"- If nothing useful and true can be said, reply exactly SKIP.",
		"Reply with the message only.",
	].join("\n");

export function beatPrompt(
	kind: BeatKind,
	input: {
		name: string;
		purpose?: string;
		ask: string;
		steps: readonly string[];
		said: readonly string[];
		minutes?: number;
	},
): string {
	const steps =
		input.steps
			.slice(-10)
			.map((step) => `- ${step}`)
			.join("\n") || "- (none yet)";
	const said = input.said.map((line) => `- ${line}`).join("\n") || "- (nothing yet)";
	const head = [
		`You write one short chat message for ${input.name}. ${input.name} is working on the owner's request right now; another process does the work. You only write a short message the owner sees while it runs.`,
		input.purpose ? `What ${input.name} is for: ${input.purpose.slice(0, 400)}` : "",
		"",
		"The owner's message:",
		"<<<",
		input.ask.slice(0, ASK_CHARS),
		">>>",
	];
	if (kind === "ack")
		return [
			...head,
			"",
			"Write the acknowledgement they see first.",
			"- A small ask (one quick lookup or question): reply exactly GENERAL and the app picks a short ack.",
			`- A bigger ask (several steps): one line under 14 words naming what you will look at or check, starting with "I'll" or a verb, no full stop at the end ("I'll go through the logs", "Checking your calendar for Friday"). Never an outcome or an action in the world (joining, sending, buying, booking, fixing, opening, scheduling): ${input.name} may not be able to, and says so itself. Never their message said back, never the steps, never a time.`,
			'- Never "On it", never a stock phrase like "I\'d be happy to help".',
			"- Reply exactly SKIP if the message is a greeting, thanks, small talk, the owner venting, or an FYI or update that needs no answer.",
			RULES(input.name),
		].join("\n");
	if (kind === "plan")
		return [
			...head,
			"",
			`${input.name} already told them:`,
			said,
			"",
			`What ${input.name} has done so far:`,
			steps,
			"",
			"Write the second message: what they will get and its shape (a short list, a table, a file, a link, a summary), and any default you can see being assumed.",
			"- At most 12 words, one line, no full stop at the end. Do not repeat what was already said.",
			"- Never promise a check or anything else that is not already among the steps. If what was said already tells them what they will get, reply exactly SKIP.",
			RULES(input.name),
		].join("\n");
	return [
		...head,
		"",
		`${input.name} has been working for about ${input.minutes ?? 2} minutes. Already said:`,
		said,
		"",
		"Steps so far:",
		steps,
		"",
		"Write a short progress note: what has been covered so far, taken only from the steps, and what it is on now. 10 to 30 words. Not a status ping: say something concrete.",
		RULES(input.name),
	].join("\n");
}

export function cleanBeat(kind: BeatKind, reply: string): string | undefined {
	let text = reply
		.replace(/\r/g, "")
		.trim()
		.replace(/^(?:message|ack|reply|answer)\s*:\s*/i, "")
		.replace(/^["“'‘]+|["”'’]+$/g, "")
		.trim();
	if (kind === "ack" && /^GENERAL\.?$/.test(text)) return "GENERAL";
	if (
		!text ||
		/\bSKIP\b/.test(text) ||
		text.includes("```") ||
		text.split("\n").filter((line) => line.trim()).length > 2
	)
		return undefined;
	text = text
		.replace(/\s+/g, " ")
		.replace(/\s*!+/g, ".")
		.replace(/\.\.+$/, ".");
	const words = text.split(" ").length;
	if (words < MIN_WORDS[kind] || words > MAX_WORDS[kind] || /\?\s*$/.test(text) || ABOUT_ITSELF.test(text))
		return kind === "ack" && words > MAX_WORDS.ack ? "GENERAL" : undefined;
	if (kind === "ack" && STOCK_ACK.test(text.replace(/[.,…]+$/, "").trim())) return "GENERAL";
	return text;
}

const FILLER = new Set(
	"i i'll ill will a an the and then to of for in on it my your you me with what that this is be as so now".split(" "),
);
const wordsOf = (text: string) =>
	new Set(
		text
			.toLowerCase()
			.replace(/[^\p{L}\p{N}' ]+/gu, " ")
			.split(/\s+/)
			.filter((word) => word && !FILLER.has(word))
			.map((word) => word.replace(/(?:ing|ed|es|s)$/, "")),
	);

export function repeats(text: string, said: readonly string[]): boolean {
	const words = wordsOf(text);
	if (words.size === 0) return false;
	return said.some((line) => {
		const other = wordsOf(line);
		let shared = 0;
		for (const word of words) if (other.has(word)) shared += 1;
		return shared / Math.min(words.size, other.size || 1) >= 0.6;
	});
}

export function generalAck(recent: readonly string[]): string {
	return GENERAL_ACKS.find((line) => !recent.includes(line)) ?? GENERAL_ACKS[0];
}

export const QUICK_UPDATES_RULE =
	"When work needs tools, the app sends a short ack in your name as you start, and past about 15 seconds a line on what they will get; you do not see them. Never write either yourself, nor a line naming the goal or steps: your first words are the result.";
