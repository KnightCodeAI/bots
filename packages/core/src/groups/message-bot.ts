import { defineTool } from "@knightcode/durable";
import { arr, lit, obj, opt, str, union } from "@knightcode/schema";

export const MESSAGE_MAX = 8_000;
export const MAX_HOPS = 6;
export const MESSAGE_FILES_MAX = 5;

export type Intent = "request" | "question" | "status" | "result";

export interface BotMessage {
	id: string;
	fromBot: string;
	fromName: string;
	toBot: string;
	text: string;
	intent: Intent;
	hop: number;
	replyTo?: string;
	files?: { id: string; name: string; size: number }[];
}

export interface Directory {
	bots(): Promise<{ id: string; name: string; purpose: string }[]>;
}

export type SendResult = { ok: true; id: string } | { ok: false; reason: string };

export interface MessageDeps {
	directory: Directory;
	hop(): number | Promise<number>;
	send(
		message: Omit<BotMessage, "id" | "fromBot" | "fromName" | "hop" | "files"> & { paths?: string[] },
	): Promise<SendResult>;
}

export function nextHop(currentHop: number): { ok: true; hop: number } | { ok: false; reason: string } {
	const hop = currentHop + 1;
	if (hop > MAX_HOPS)
		return {
			ok: false,
			reason: `This chain of bot messages has reached ${MAX_HOPS} hops. Do not message another bot; tell the owner what you have and what is left.`,
		};
	return { ok: true, hop };
}

const text = (value: string, isError = false) => ({
	output: [{ type: "text" as const, text: value }],
	...(isError ? { isError } : {}),
});

export function teamText(bots: readonly { name: string; purpose: string }[]): string | undefined {
	if (bots.length === 0) return undefined;
	return [
		"The owner's other bots, which you can reach with message_bot by name (to ask, hand over work, or report back):",
		...bots.map((bot) => `- ${bot.name}${bot.purpose ? `: ${bot.purpose}` : ""}`),
	].join("\n");
}

export function messageBotTool(deps: MessageDeps) {
	return defineTool({
		name: "message_bot",
		description:
			"Message another of the owner's bots: request, question, status or result. Replies arrive later. `files`: file paths to send (up to 5).",
		parameters: obj({
			to: str({ description: "The bot's name or id" }),
			text: str(),
			intent: union([lit("request"), lit("question"), lit("status"), lit("result")]),
			files: opt(arr(str())),
		}),
		execute: async (args) => {
			if (args.text.length > MESSAGE_MAX) return text(`Keep a bot message under ${MESSAGE_MAX} characters.`, true);
			const hop = nextHop(await deps.hop());
			if (!hop.ok) return text(hop.reason, true);
			if ((args.files?.length ?? 0) > MESSAGE_FILES_MAX)
				return text(`Send at most ${MESSAGE_FILES_MAX} files with one message.`, true);
			const bots = await deps.directory.bots();
			const wanted = args.to.trim().toLowerCase();
			const target = bots.find((bot) => bot.id === args.to || bot.name.toLowerCase() === wanted);
			if (!target)
				return text(
					`No bot called ${args.to}. Your bots: ${bots.map((bot) => `${bot.name} (${bot.purpose || "no purpose set"})`).join("; ")}.`,
					true,
				);
			const sent = await deps.send({
				toBot: target.id,
				text: args.text,
				intent: args.intent,
				...(args.files?.length ? { paths: args.files } : {}),
			});
			return sent.ok ? text(`Sent to ${target.name}. Its reply will come as a message.`) : text(sent.reason, true);
		},
	});
}
