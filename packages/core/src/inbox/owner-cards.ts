import type { Card } from "@bots/protocol";
import type { Database } from "@bots/ports";
import { defineTool, type ToolRegistration } from "@knightcode/durable";
import { arr, bool, obj, opt, str } from "@knightcode/schema";
import { END_TURN } from "../actions/action-tools.ts";
import { addCard } from "../threads/host-entries.ts";
import { ASKED_OWNER } from "../threads/model-reply.ts";
import { Inbox } from "./inbox.ts";

export interface OwnerCardsContext {
	database: Database;
	accountId: string;
	botId: string;
	waiting(title: string, typed: boolean): Promise<void>;
	takeoverRequested(): Promise<void>;
	beforeTakeover?(): Promise<{ refused?: string; site?: string; check?: boolean }>;
	watchCheck?(entryId: string, site: string): void;
}

export function ownerCardTools(context: OwnerCardsContext): ToolRegistration[] {
	const asked = { output: [{ type: "text" as const, text: ASKED_OWNER }], control: END_TURN };
	return [
		defineTool({
			name: "ask_owner",
			description:
				"Ask the owner one short question as a card with up to 6 choices to tap (they can also type their own answer unless allowOther is false). Use it when you need their decision to go on; end your turn after asking. `content`: the draft or list they decide on (Markdown). When you need several answers before you can go on (a day and a time, a size and a colour), ask them in one card: put the first in question and choices, and up to 3 more in `more`; the owner answers them together.",
			parameters: obj({
				question: str(),
				choices: arr(str()),
				allowOther: opt(bool()),
				content: opt(str()),
				more: opt(arr(obj({ question: str(), choices: arr(str()) }))),
			}),
			execute: async (args) => {
				const more = (args.more ?? [])
					.filter((one) => one.question.trim() && one.choices.length > 0)
					.slice(0, 3)
					.map((one) => ({
						question: one.question.slice(0, 300),
						choices: one.choices.slice(0, 6).map((choice) => choice.slice(0, 80)),
					}));
				const question = [args.question, ...more.map((one) => one.question)].join(" / ").slice(0, 300);
				await cardWithItem(
					context,
					{
						type: "question",
						question: args.question.slice(0, 300),
						choices: args.choices.slice(0, 6).map((choice) => choice.slice(0, 80)),
						allowOther: args.allowOther ?? true,
						...(args.content?.trim() ? { content: args.content.trim().slice(0, 4000) } : {}),
						...(more.length ? { more } : {}),
					},
					"question",
					question.slice(0, 200),
				);
				await context.waiting(question, true);
				return asked;
			},
		}) as ToolRegistration,
		defineTool({
			name: "request_takeover",
			description:
				"Ask the owner to take over your screen for what only they can do (a sign-in you lack, a CAPTCHA, a code sent to their phone). `reason`: what they should do, in one sentence. End your turn; you hear when they are done or skip it.",
			parameters: obj({ reason: str() }),
			execute: async (args) => {
				const title = args.reason.slice(0, 200);
				const look = (await context.beforeTakeover?.().catch(() => undefined)) ?? {};
				if (look.refused) return { output: [{ type: "text" as const, text: look.refused }] };
				const entryId = await cardWithItem(
					context,
					{
						type: "takeover",
						reason: title,
						state: "requested",
						...(look.site ? { site: look.site } : {}),
						...(look.check ? { check: true } : {}),
					},
					"takeover",
					title,
				);
				if (look.check && look.site) context.watchCheck?.(entryId, look.site);
				await context.takeoverRequested();
				await context.waiting(title, false);
				return asked;
			},
		}) as ToolRegistration,
	];
}

async function cardWithItem(
	context: OwnerCardsContext,
	card: Card,
	kind: "question" | "takeover",
	title: string,
): Promise<string> {
	const { database, accountId, botId } = context;
	return database.account(accountId, async (sql) => {
		const entry = await addCard(sql, accountId, botId, card);
		await new Inbox(sql, accountId).add({ kind, botId, title, entryId: entry.id });
		return entry.id;
	});
}

export type OwnerCard = Extract<Card, { type: "question" | "takeover" }>;

export function answeredCard(card: Card, value: string): OwnerCard | undefined {
	const answer = value.trim().slice(0, 500);
	if (card.type === "question") return card.answer === undefined && answer ? { ...card, answer } : undefined;
	if (card.type !== "takeover" || (card.state !== "requested" && card.state !== "active")) return undefined;
	if (answer === "done") return { ...card, state: "released" };
	if (answer === "cleared") return { ...card, state: "released", cleared: true };
	if (answer === "skip") return { ...card, state: "skipped" };
	return undefined;
}

export function answerNote(card: OwnerCard): string {
	if (card.type === "question")
		return card.more?.length
			? `The owner answered your questions:\n${card.answer}`
			: `The owner answered your question "${card.question}": ${card.answer}`;
	if (card.cleared)
		return `The security check${card.site ? ` on ${card.site}` : ""} cleared by itself, so your screen came back without the owner. Look at the page again and go on.`;
	return card.state === "released"
		? `The owner finished with your screen ("${card.reason}") and handed control back. Look at the screen again and go on.`
		: `The owner skipped taking control ("${card.reason}"). Go on without it, or tell them what you could not do.`;
}
