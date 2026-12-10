import { answerCardsAsText } from "./answer-card.ts";

export const BUBBLE_BREAK = /^ {0,3}---\s*$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;

export function bubbles(text: string): string[] {
	const out: string[][] = [[]];
	let fence: string | undefined;
	for (const line of text.split(/\r?\n/)) {
		const marker = FENCE.exec(line)?.[1];
		if (fence) {
			if (marker && marker[0] === fence[0] && marker.length >= fence.length && line.trim() === marker)
				fence = undefined;
		} else if (marker) fence = marker;
		else if (BUBBLE_BREAK.test(line)) {
			out.push([]);
			continue;
		}
		out.at(-1)!.push(line);
	}
	return out.map((lines) => lines.join("\n").trim()).filter(Boolean);
}

export function previewLine(text: string, max = 200): string {
	return answerCardsAsText(bubbles(text).join("\n"))
		.replace(
			/```chart[^\n]*\n([\s\S]*?)```/g,
			(_, spec: string) => `Chart: ${/"title"\s*:\s*"([^"]*)"/.exec(spec)?.[1] ?? "untitled"} `,
		)
		.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
		.replace(/^[ \t]*\|?(?:[ \t]*:?-{3,}:?[ \t]*\|)+[ \t]*:?-*:?[ \t]*$/gm, "")
		.replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (_, row: string) =>
			row
				.split("|")
				.map((cell) => cell.trim())
				.filter(Boolean)
				.join(" · "),
		)
		.replace(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d+[.)])\s+/gm, "")
		.replace(/\*\*|__|~~|`/g, "")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, max);
}
