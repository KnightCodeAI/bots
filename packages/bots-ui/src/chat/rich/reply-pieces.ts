// Splitting tables out of a reply follows dusk bot (https://github.com/DuskBotAI/duskbot), src/lib/formatted-reply.ts,
// used with its maintainer's permission; see THIRD-PARTY-NOTICES.md. Copyright 2026 dusk bot.
//
// A bot's reply as the transcript lays it out: its words in bubbles, and each answer card and table on its own between
// them, in order. A table in a bubble is squeezed to the bubble's width and boxed inside its fill; on its own it is a
// card as wide as its columns need, up to the transcript's.
import { type AnswerCard, parseAnswerCard } from "@knightcode/bots-protocol";

export type ReplyPiece = { text: string } | { card: AnswerCard } | { table: string };

const CARD = /```card[^\n]*\n([\s\S]*?)```/g;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const PIPE_ROW = /^ {0,3}\|/;
const DELIMITER_ROW = /^ {0,3}\|?(?: *:?-+:? *\|)+(?: *:?-+:? *)?$/;

/** A reply cut at its answer cards (complete ```card blocks that parse) and its tables. A reply with neither is one
 * piece of text. */
export function splitReply(text: string): ReplyPiece[] {
	const pieces: ReplyPiece[] = [];
	let rest = 0;
	for (const match of text.matchAll(CARD)) {
		const card = parseAnswerCard(match[1]!);
		if (!card) continue;
		pieces.push(...splitTables(text.slice(rest, match.index)));
		pieces.push({ card });
		rest = match.index + match[0].length;
	}
	pieces.push(...splitTables(text.slice(rest)));
	return pieces.length ? pieces : [{ text }];
}

/**
 * Prose and the tables in it. A table starts at a line opening with "|" that a delimiter row follows, and runs while
 * lines open with "|"; nothing inside a code fence counts. Blank prose between two pieces is dropped.
 */
export function splitTables(text: string): ReplyPiece[] {
	const lines = text.split(/\r?\n/);
	const pieces: ReplyPiece[] = [];
	let prose: string[] = [];
	const flush = () => {
		const body = prose.join("\n").trim();
		prose = [];
		if (body) pieces.push({ text: body });
	};
	let fence: string | null = null;
	for (let index = 0; index < lines.length; index++) {
		const line = lines[index]!;
		const marker = FENCE.exec(line)?.[1];
		if (fence) {
			// A fence closes on a bare line of the same character, at least as long as the one that opened it.
			if (marker && marker[0] === fence[0] && marker.length >= fence.length && line.trim() === marker) fence = null;
			prose.push(line);
			continue;
		}
		if (marker) {
			fence = marker;
			prose.push(line);
			continue;
		}
		if (!PIPE_ROW.test(line) || !DELIMITER_ROW.test(lines[index + 1] ?? "")) {
			prose.push(line);
			continue;
		}
		let end = index + 2;
		while (end < lines.length && PIPE_ROW.test(lines[end]!)) end++;
		flush();
		pieces.push({ table: lines.slice(index, end).join("\n") });
		index = end - 1;
	}
	flush();
	return pieces;
}

// One to three emoji and nothing else (skin tones, flags, joiners and keycaps included): drawn large, with no bubble.
// Joiners, variation selectors and keycaps are matched one code point at a time on purpose.
const EMOJI_RUN =
	/^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}\u{200D}\u{FE0F}\u{20E3}])+$/u;

export function emojiOnly(text: string): boolean {
	const bare = text.replace(/\s/g, "");
	if (!bare || !EMOJI_RUN.test(bare) || !/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(bare)) return false;
	return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(bare)].length <= 3;
}
