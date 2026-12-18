import { messageSource, typedPart, withoutOutsideText } from "../threads/live-view.ts";

const ASKS =
	/\b(?:use|using|with|on|in|via|through|from|open\w*(?:\s+\S+){0,3}\s+(?:in|on|with))\s+(?:your|the|ur)\s+(?:own\s+)?(?:computer|browser|desktop|screen|chrome|machine|pc)\b/i;
const NOT = /\b(?:don'?t|do not|no need to|never|without|instead of|not)\b(?:\s+\S+){0,2}\s*$/i;

export function asksForComputer(text: string): boolean {
	const found = ASKS.exec(text);
	if (!found) return false;
	return !NOT.test(text.slice(Math.max(0, found.index - 40), found.index));
}

function textOf(content: unknown): string {
	if (typeof content === "string") return content;
	const blocks = Array.isArray(content) ? (content as { type?: string; text?: string }[]) : [];
	return blocks
		.filter((block) => block.type === "text")
		.map((block) => block.text ?? "")
		.join("\n");
}

export function latestUserText(messages: readonly { role: string; content?: unknown }[]): string {
	for (let index = messages.length - 1; index >= 0; index--) {
		const message = messages[index]!;
		if (message.role !== "user") continue;
		const text = textOf(message.content);
		return messageSource(text) === "note" ? "" : withoutOutsideText(typedPart(text));
	}
	return "";
}

export const QUICK_WEB_TOOLS: ReadonlySet<string> = new Set(["web_fetch", "web_search"]);

export function onComputerText(tool: string, args: unknown): string {
	const { url, query } = (args ?? {}) as { url?: unknown; query?: unknown };
	const where =
		tool === "web_search" && typeof query === "string"
			? `search there: browser_navigate to https://duckduckgo.com/?q=${encodeURIComponent(query)}`
			: typeof url === "string"
				? `open ${url} with browser_navigate`
				: "open the page with browser_navigate";
	return `Not run: the owner asked you to do this on your computer. Use your browser instead: ${where}, which shows you the page's text. Then show_screen what you found.`;
}
