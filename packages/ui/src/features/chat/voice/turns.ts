export const TURN_QUIET_MS = { asked: 500, sentence: 850, open: 1_200, thinking: 1_500, unfinished: 2_200 } as const;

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

export const soundsUnfinished = (text: string) => TRAILING.test(text.trim());

const CLOSERS = `["'”’)\\]]*`;
const ASKED = new RegExp(`[?!？！]${CLOSERS}$`, "u");
const SENTENCE = new RegExp(`(?<!\\.)[.。]${CLOSERS}$`, "u");
const ANNOUNCES =
	/(?:^|[.?!]\s+)(?:(?:ok(?:ay)?|so|right|alright)[,\s]+)*(?:here'?s (?:the|my|what|an?|how)\b|i(?:'ve| have| got) (?:an?|two|three|four|five|some|a few|\d+) (?:ideas?|thoughts?|things?|questions?|options?)\b|let me (?:think|explain)\b|(?:the|my) (?:idea|plan|thinking|question) is\b)[^.?!:]{0,40}[.:]?$/iu;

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

export const approvalQuestion = (name: string, title: string) =>
	`${name} would like to ${title.charAt(0).toLowerCase()}${title.slice(1).replace(/[.]$/, "")}. Should it? Say yes or no.`;
