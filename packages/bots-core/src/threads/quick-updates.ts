// Adapted from dusk bot (https://github.com/DuskBotAI/duskbot), server/turn-beats.ts, used with its maintainer's
// permission; see THIRD-PARTY-NOTICES.md. Copyright 2026 dusk bot.
//
// Quick updates: the rhythm of a working turn, kept by the app rather than left to the model. A short ack a few seconds
// after the owner asks for real work; on a job past fifteen seconds, a second message saying what they will get; on a
// long job a milestone when nothing has been said for a minute. A small model writes each one in the bot's voice from
// what the owner asked and the steps so far; the bot's own run goes on untouched and never sees them. A beat is dropped
// the moment the bot has said something itself.

export type BeatKind = "ack" | "plan" | "milestone";

/** The ack waits this long for the bot to answer by itself first, and only once a step is under way. */
export const ACK_AFTER_MS = 4_000;
/** Work that shows no step at all still gets its ack by here. */
export const ACK_SILENT_MS = 6_000;
/** The second message, only for a job that runs past this. */
export const PLAN_AFTER_MS = 15_000;
/** A milestone after this long without any message, while the work goes on; at most this many. */
export const MILESTONE_QUIET_MS = 60_000;
export const MAX_MILESTONES = 5;

const MAX_WORDS = { ack: 16, plan: 20, milestone: 45 } as const;
const MIN_WORDS = { ack: 1, plan: 3, milestone: 3 } as const;
const ASK_CHARS = 1_500;

/** The acks for a small ask, rotated so a chat does not hear the same one twice in a row. */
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

/** Stock lines a writer reaches for on its own; each is swapped for the next one in the rotation. */
const STOCK_ACK =
	/^(?:on it|on it now|one sec(?:ond)?|looking now|got it|sure|sure thing|okay|ok|will do|right away|working on it|checking|let me check|let me look)$/i;
const ABOUT_ITSELF = /\ba (?:brief |short |quick )?confirmation\b|\bmy (?:reply|response|answer)\b/i;
/** A message that is not a request for work: no ack for it. */
const NOT_WORK =
	/^\s*(?:hi|hey|hello|yo|thanks?|thank you|ok(?:ay)?|cool|nice|great|lol|haha|good (?:morning|night|evening)|bye)\b[\s!.?]*$/i;

export interface BeatState {
	/** Since the run started. */
	elapsedMs: number;
	/** Since the bot or a beat last said something (or the run started). */
	quietMs: number;
	/** A step (a tool) is under way or has run. */
	working: boolean;
	/** The bot said something itself in this run. */
	botSpoke: boolean;
	/** The beats sent so far in this run. */
	sent: readonly BeatKind[];
	/** The ack said what the bot will do ("I'll go through the logs…"), not a stock line: no second message then. */
	ackSaidGoal?: boolean;
	/** What the owner asked. */
	ask: string;
}

/** The beat due now, if any. */
export function dueBeat(state: BeatState): BeatKind | undefined {
	if (!state.ask.trim() || NOT_WORK.test(state.ask)) return undefined;
	const has = (kind: BeatKind) => state.sent.includes(kind);
	if (!has("ack")) {
		if (state.botSpoke) return undefined;
		if ((state.working && state.elapsedMs >= ACK_AFTER_MS) || state.elapsedMs >= ACK_SILENT_MS) return "ack";
		return undefined;
	}
	// An ack that named the goal already told them what is coming: a second line would only say it again.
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

/** What the writer is asked for one beat. */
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
			'- A bigger ask (several steps, or one that sets up, changes, sends or schedules something): one line under 14 words saying what you will do, starting with "I\'ll" or a verb, no full stop at the end ("I\'ll go through the logs and find what broke", "Setting a reminder for 7"). Name the goal, never their message said back, never the steps, never a promise of a result or a time.',
			'- Never "On it", never a stock phrase like "I\'d be happy to help".',
			"- Reply exactly SKIP if the message is a greeting, thanks, small talk or the owner venting.",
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

/** The writer's reply as a chat line: "GENERAL" for a stock ack the app picks, undefined when it declined or rambled. */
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

/** Whether `text` mostly says again what one of `said` said: the same words, give or take. */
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

/** The next stock ack, never one of the last few this chat heard. */
export function generalAck(recent: readonly string[]): string {
	return GENERAL_ACKS.find((line) => !recent.includes(line)) ?? GENERAL_ACKS[0];
}

/** What the bot is told in its prompt when quick updates are on: the ack and the second message are the app's. */
export const QUICK_UPDATES_RULE =
	"When work needs tools, the app sends a short ack in your name as you start, and past about 15 seconds a line on what they will get; you do not see them. Never write either yourself, nor a line naming the goal or steps: your first words are the result.";
