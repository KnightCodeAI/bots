import { bubbles } from "@heygofer/protocol";

const FENCE = /^```/;

export const bareEmoji = (emoji: string) => emoji.replace(/\uFE0F|\p{Emoji_Modifier}/gu, "");

export function splitMarkdown(text: string, limit: number): string[] {
	return bubbles(text).flatMap((bubble) => chunk(bubble, limit));
}

function chunk(text: string, limit: number): string[] {
	const out: string[] = [];
	let rest = text.trim();
	let reopen = "";
	while (rest.length > 0) {
		rest = reopen + rest;
		if (rest.length <= limit) {
			out.push(rest);
			break;
		}
		const room = limit - 4;
		let cut = -1;
		for (const separator of ["\n\n", "\n", " "]) {
			let at = rest.lastIndexOf(separator, room);
			while (at > room / 4 && /\[[^\]\n]*(?:\]\([^)\s]*)?$/.test(rest.slice(0, at)))
				at = rest.lastIndexOf(separator, at - 1);
			if (at > room / 4) {
				cut = at;
				break;
			}
		}
		if (cut < 0) cut = room;
		let piece = rest.slice(0, cut).trimEnd();
		rest = rest.slice(cut).replace(/^\s+/, "");
		const fences = piece.split("\n").filter((line) => FENCE.test(line));
		if (fences.length % 2 === 1) {
			piece += "\n```";
			reopen = `${fences.at(-1)!.trim()}\n`;
		} else reopen = "";
		out.push(piece);
	}
	return out;
}

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function shelter(markdown: string, block: (lang: string, code: string) => string, span: (code: string) => string) {
	const kept: string[] = [];
	const keep = (value: string) => `\u0000${kept.push(value) - 1}\u0000`;
	const text = markdown
		.replace(/```([\w+-]*)\n?([\s\S]*?)```/g, (_match, lang: string, code: string) =>
			keep(block(lang, code.replace(/\n$/, ""))),
		)
		.replace(/`([^`\n]+)`/g, (_match, code: string) => keep(span(code)));
	return {
		text,
		// oxlint-disable-next-line no-control-regex -- U+0000 marks a kept block because no message text contains it
		restore: (out: string) => out.replace(/\u0000(\d+)\u0000/g, (_match, index: string) => kept[Number(index)]!),
	};
}

export function toTelegramHtml(markdown: string): string {
	const { text, restore } = shelter(
		markdown,
		(lang, code) =>
			lang
				? `<pre><code class="language-${escapeHtml(lang)}">${escapeHtml(code)}</code></pre>`
				: `<pre>${escapeHtml(code)}</pre>`,
		(code) => `<code>${escapeHtml(code)}</code>`,
	);
	const html = escapeHtml(text)
		.replace(
			/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g,
			(_match, label: string, url: string) => `<a href="${url.replace(/"/g, "&quot;")}">${label}</a>`,
		)
		.replace(/^#{1,6}\s+(.+)$/gm, "<b>$1</b>")
		.replace(
			/\*\*([^*\n]+)\*\*|__([^_\n]+)__/g,
			(_match, a: string | undefined, b: string | undefined) => `<b>${a ?? b}</b>`,
		)
		.replace(/(^|[^\w*])\*([^*\n]+)\*(?!\w)/g, "$1<i>$2</i>")
		.replace(/~~([^~\n]+)~~/g, "<s>$1</s>")
		.replace(/^(\s*)[-*]\s+/gm, "$1• ");
	return restore(html);
}

export function toSlackMrkdwn(markdown: string): string {
	const { text, restore } = shelter(
		markdown,
		(_lang, code) => `\`\`\`${code}\`\`\``,
		(code) => `\`${code}\``,
	);
	const out = text
		// Slack reads &, < and > as its own control characters.
		.replace(/&/g, "&amp;")
		.replace(/<(?!https?:)/g, "&lt;")
		.replace(/(?<!https?:[^\s]*)>/g, "&gt;")
		.replace(
			/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g,
			(_match, label: string, url: string) => `<${url}|${label.replace(/\|/g, "/")}>`,
		)
		.replace(/^#{1,6}\s+(.+)$/gm, (_match, heading: string) => `**${heading.replaceAll("**", "")}**`)
		.replace(/(^|[^\w*])\*([^*\n]+)\*(?!\w)/g, "$1_$2_")
		.replace(
			/\*\*([^*\n]+)\*\*|__([^_\n]+)__/g,
			(_match, a: string | undefined, b: string | undefined) => `*${a ?? b}*`,
		)
		.replace(/~~([^~\n]+)~~/g, "~$1~")
		.replace(/^(\s*)[-*]\s+/gm, "$1• ");
	return restore(out);
}

export function speakerLine(name: string, markdown: string): string {
	if (!markdown.trim()) return markdown;
	const block = /^\s*(?:#|```|[-*+] |\d+[.)] |>|\|)/.test(markdown);
	return `**${name}:**${block ? "\n" : " "}${markdown.trimStart()}`;
}

export function toStarMarks(markdown: string): string {
	return markdown
		.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
		.replace(/\*\*([^*]+)\*\*/g, "*$1*")
		.replace(/__([^_]+)__/g, "*$1*")
		.replace(/~~([^~]+)~~/g, "~$1~")
		.replace(/^#{1,6}\s+(.+)$/gm, "*$1*")
		.replace(/^\s*[-*]\s+/gm, "• ");
}
