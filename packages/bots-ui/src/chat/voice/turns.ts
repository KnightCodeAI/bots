// Adapted from dusk bot (https://github.com/DuskBotAI/duskbot), src/lib/voice-call/turn-end.ts and vad.ts, used with
// its maintainer's permission; see THIRD-PARTY-NOTICES.md. Copyright 2026 dusk bot.
//
// How a call reads the owner's words: when their turn is over (by how finished the words sound), whether a spoken
// answer to an approval is a clear yes or no, and what the bot says to ask for one.

/**
 * Quiet after the last word before a turn goes, by how finished the words sound: a question goes as soon as the owner
 * stops, a full sentence after a short beat, words with no ending wait out a breath, a trailing "and" or "um" waits
 * longest. Someone thinking out loud (a long turn) gets a longer beat between sentences.
 */
export const TURN_QUIET_MS = { asked: 500, sentence: 850, open: 1_200, thinking: 1_500, unfinished: 2_200 } as const;

/** Words past which a turn reads as thinking out loud rather than a quick ask. */
export const THINKING_WORDS = 22;

const TRAILING = new RegExp(
	`(?:^|\\s)(?:${[
		"and",
		"but",
		"so",
		"or",
		"because",
		"um+",
		"uh+",
		"like",
		"the",
		"a",
		"an",
		"to",
		"with",
		"of",
		"for",
		"if",
		"then",
		"which",
		"that",
	].join("|")})[,.…]?$`,
	"iu",
);

/** A turn that stops on one of these words is usually a pause for thought, not the end. */
export const soundsUnfinished = (text: string) => TRAILING.test(text.trim());

const CLOSERS = `["'”’)\\]]*`;
const ASKED = new RegExp(`[?!？！]${CLOSERS}$`, "u");
const SENTENCE = new RegExp(`(?<!\\.)[.。]${CLOSERS}$`, "u");
// A sentence that announces more is coming: "Here's the plan." "I have three ideas."
const ANNOUNCES =
	/(?:^|[.?!]\s+)(?:(?:ok(?:ay)?|so|right|alright)[,\s]+)*(?:here'?s (?:the|my|what|an?|how)\b|i(?:'ve| have| got) (?:an?|two|three|four|five|some|a few|\d+) (?:ideas?|thoughts?|things?|questions?|options?)\b|let me (?:think|explain)\b|(?:the|my) (?:idea|plan|thinking|question) is\b)[^.?!:]{0,40}[.:]?$/iu;

/** How long the owner may be quiet before their turn goes, from the words heard so far (undefined: none heard yet). */
export function turnQuietMs(said: string | undefined, fallback: number): number {
	const text = said?.trim();
	if (!text) return fallback;
	if (soundsUnfinished(text) || text.endsWith(":") || ANNOUNCES.test(text)) return TURN_QUIET_MS.unfinished;
	if (ASKED.test(text)) return TURN_QUIET_MS.asked;
	const long = text.split(/\s+/).length >= THINKING_WORDS;
	if (SENTENCE.test(text)) return long ? TURN_QUIET_MS.thinking : TURN_QUIET_MS.sentence;
	return long ? TURN_QUIET_MS.thinking : TURN_QUIET_MS.open;
}

const YES =
	/^(?:yes|yeah|yep|yup|sure|ok(?:ay)?|allow(?: it)?|approve(?: it)?|go ahead|do it|send it|please do|that'?s fine|fine|correct)\b/i;
const NO = /^(?:no|nope|nah|don'?t|do not|deny|decline|stop|cancel|never mind|wait|hold on|not now|reject)\b/i;

/**
 * A spoken answer to an approval, only when it is clear: "yes", "go ahead" allow, "no", "don't" deny; anything else
 * (both, neither, a question back) is unclear and asked again.
 */
export function spokenDecision(words: string): "allow" | "deny" | undefined {
	const said = words
		.trim()
		.toLowerCase()
		.replace(/^(?:um+|uh+|well|so|oh)[,\s]+/, "")
		.replace(/[.!?,]+$/, "");
	const yes = YES.test(said);
	const no = NO.test(said) || /\b(?:no|don'?t|deny)\b/.test(said);
	if (yes && !no) return "allow";
	if (no && !yes) return "deny";
	return undefined;
}

/** What the bot says to ask for an approval on a call. */
export const approvalQuestion = (name: string, title: string) =>
	`${name} would like to ${title.charAt(0).toLowerCase()}${title.slice(1).replace(/[.]$/, "")}. Should it? Say yes or no.`;
