import { answerCardsAsText } from "./answer-card.ts";
export function previewLine(text: string, max = 200): string {
	return answerCardsAsText(text)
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
