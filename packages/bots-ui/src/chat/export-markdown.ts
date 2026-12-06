// A chat as a Markdown file the owner keeps: who said what and when, with cards, routine runs, notes and attachments
// in words. Read from the chat's history as the owner sees it (cleared parts stay out).
import type { Bot, Entry } from "@knightcode/bots-protocol";

type Card = Extract<Entry, { kind: "card" }>["card"];

const time = (at: number, timeZone?: string) =>
	new Intl.DateTimeFormat("en-GB", {
		dateStyle: "medium",
		timeStyle: "short",
		...(timeZone ? { timeZone } : {}),
	}).format(at);

/** One card in a line or two of words. */
function cardText(card: Card): string {
	switch (card.type) {
		case "question":
			return `**Question:** ${card.question}${card.choices.length ? ` (${card.choices.join(" / ")})` : ""}${card.answer ? `\n\n**Answer:** ${card.answer}` : ""}`;
		case "approval":
			return `**Approval (${card.approval.state}):** ${card.approval.action.title}${(card.approval.action.details ?? []).map((field) => `\n- ${field.label}: ${field.value.replace(/\n/g, " ")}`).join("")}`;
		case "coding":
			return `**Coding task (${card.state}):** ${card.task} in ${card.repo}${card.prUrl ? ` ([pull request](${card.prUrl}))` : ""}`;
		case "takeover":
			return `**Asked you to take over (${card.state}):** ${card.reason}`;
		case "nudge":
			return `**Prepared:** ${card.title}. ${card.summary}`;
		case "helper":
			return `**Helper (${card.state}):** ${card.title}${card.result ? `\n\n${card.result}` : ""}`;
		case "skill-draft":
			return `**Skill draft (${card.state}):** ${card.draft.name}`;
		case "routine":
			return `**Routine:** ${card.name}`;
		case "settings-change":
			return `**Changed ${card.field}:** ${card.before} → ${card.after}${card.undone ? " (undone)" : ""}`;
		case "secret-request":
			return `**Asked for ${card.name}** (${card.origin}, ${card.state})`;
		case "connect-app":
			return `**Offered to connect ${card.name}**`;
		case "run-setup":
			return `**Set up:** ${card.skill}`;
		default:
			return `**${card.type.replace(/-/g, " ")}**${"title" in card && typeof card.title === "string" ? `: ${card.title}` : ""}`;
	}
}

/** The chat's entries as Markdown, oldest first. */
export function chatMarkdown(
	bot: Pick<Bot, "name">,
	entries: readonly Entry[],
	options: { now?: number; timeZone?: string; ownerName?: string; botNames?: Record<string, string> } = {},
): string {
	const owner = options.ownerName || "You";
	const nameOf = (botId?: string) => (botId && options.botNames?.[botId]) || bot.name;
	const lines = [`# Chat with ${bot.name}`, "", `Exported ${time(options.now ?? Date.now(), options.timeZone)}.`, ""];
	for (const entry of entries) {
		const at = time(entry.createdAt, options.timeZone);
		switch (entry.kind) {
			case "message": {
				if (entry.streaming) continue;
				lines.push(`### ${entry.role === "user" ? owner : nameOf(entry.botId)} · ${at}`, "");
				if (entry.quote) lines.push(...entry.quote.split("\n").map((line) => `> ${line}`), "");
				lines.push(entry.text);
				for (const file of entry.attachments ?? []) lines.push("", `📎 ${file.name}`);
				lines.push("");
				break;
			}
			case "card":
				lines.push(`### ${nameOf(entry.botId)} · ${at}`, "", cardText(entry.card), "");
				break;
			case "bot-message":
				lines.push(
					`### ${entry.direction === "to" ? `${bot.name} → ${nameOf(entry.peerBotId)}` : `${nameOf(entry.peerBotId)} → ${bot.name}`} · ${at}`,
					"",
					entry.text,
					"",
				);
				break;
			case "event":
				lines.push(`*${at}: ${entry.text}*`, "");
				break;
			case "routine-run":
				lines.push(`### Routine: ${entry.name} · ${at}`, "", `${entry.label ?? entry.title} (${entry.status})`, "");
				for (const message of entry.messages) if (!message.streaming) lines.push(message.text, "");
				break;
			case "turn":
				break;
		}
	}
	return `${lines.join("\n").trimEnd()}\n`;
}

/** A file name for the export: the bot's name and the day. */
export function exportFileName(bot: Pick<Bot, "name">, now = Date.now()): string {
	const day = new Date(now).toISOString().slice(0, 10);
	return `${bot.name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "chat"} chat ${day}.md`;
}
