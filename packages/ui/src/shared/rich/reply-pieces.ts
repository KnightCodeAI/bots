import { type AnswerCard, BUBBLE_BREAK, bubbles, parseAnswerCard } from "@heygofer/protocol";

export type ReplyPiece = { text: string } | { card: AnswerCard } | { table: string };

const CARD = /```card[^\n]*\n([\s\S]*?)```/g;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const PIPE_ROW = /^ {0,3}\|/;
const DELIMITER_ROW = /^ {0,3}\|?(?: *:?-+:? *\|)+(?: *:?-+:? *)?$/;

export function splitReply(reply: string): ReplyPiece[] {
	const text = bubbles(reply).join("\n\n---\n\n");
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
	return pieces.length ? pieces : [{ text: reply }];
}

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
			if (marker && marker[0] === fence[0] && marker.length >= fence.length && line.trim() === marker) fence = null;
			prose.push(line);
			continue;
		}
		if (marker) {
			fence = marker;
			prose.push(line);
			continue;
		}
		if (BUBBLE_BREAK.test(line)) {
			flush();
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

const EMOJI_RUN =
	/^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}]|\u{200D}|\u{FE0F}|\u{20E3})+$/u;

export function emojiOnly(text: string): boolean {
	const bare = text.replace(/\s/g, "");
	if (!bare || !EMOJI_RUN.test(bare) || !/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(bare)) return false;
	return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(bare)].length <= 3;
}
