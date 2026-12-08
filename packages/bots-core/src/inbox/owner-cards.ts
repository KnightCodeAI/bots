// Cards that wait for the owner: ask_owner, a question with choices to tap, and request_takeover, a request to take
// control of the bot's computer screen. Each card and its inbox item are written in one transaction; the owner's
// answer, from the chat or the inbox, becomes a note the bot goes on with.
import type { Card } from "@knightcode/bots-protocol";
import type { Database } from "@knightcode/bots-ports";
import { defineTool, type ToolRegistration } from "@knightcode/durable";
import { arr, bool, obj, opt, str } from "@knightcode/schema";
import { END_TURN } from "../actions/action-tools.ts";
import { addCard } from "../threads/host-entries.ts";
import { ASKED_OWNER } from "../threads/model-reply.ts";
import { Inbox } from "./inbox.ts";

/** What the owner cards write to, and what follows a card they show. */
export interface OwnerCardsContext {
	database: Database;
	accountId: string;
	botId: string;
	/**
	 * A card now waits for the owner: the chat shows it, their devices and waiting chat apps hear of it. `typed`: a question
	 * can also be answered by replying in the chat.
	 */
	waiting(title: string, typed: boolean): Promise<void>;
	/** A takeover was requested: the computer is kept awake while the owner comes to it. */
	takeoverRequested(): Promise<void>;
	/**
	 * Looks at the bot's page before a takeover: why it is refused (a site that blocks bots, which no one can pass, or a
	 * site already asked about in this task), else the site and whether the page shows a security check.
	 */
	beforeTakeover?(): Promise<{ refused?: string; site?: string; check?: boolean }>;
	/** A takeover for a security check: the card hands the screen back by itself once the check is gone. */
	watchCheck?(entryId: string, site: string): void;
}

/** ask_owner and request_takeover for one bot. */
export function ownerCardTools(context: OwnerCardsContext): ToolRegistration[] {
	const asked = { output: [{ type: "text" as const, text: ASKED_OWNER }], control: END_TURN };
	return [
		defineTool({
			name: "ask_owner",
			description:
				"Ask the owner one short question as a card with up to 6 choices to tap (they can also type their own answer unless allowOther is false). Use it when you need their decision to go on; end your turn after asking. `content`: the draft or list they decide on (Markdown).",
			parameters: obj({ question: str(), choices: arr(str()), allowOther: opt(bool()), content: opt(str()) }),
			execute: async (args) => {
				const question = args.question.slice(0, 300);
				await cardWithItem(
					context,
					{
						type: "question",
						question,
						choices: args.choices.slice(0, 6).map((choice) => choice.slice(0, 80)),
						allowOther: args.allowOther ?? true,
						...(args.content?.trim() ? { content: args.content.trim().slice(0, 4000) } : {}),
					},
					"question",
					args.question.slice(0, 200),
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

/** A question or takeover card. */
export type OwnerCard = Extract<Card, { type: "question" | "takeover" }>;

/**
 * The card after the owner's answer, or undefined when it takes no such answer (answered already, or not a question or
 * takeover). A takeover takes "done" or "skip".
 */
export function answeredCard(card: Card, value: string): OwnerCard | undefined {
	const answer = value.trim().slice(0, 500);
	if (card.type === "question") return card.answer === undefined && answer ? { ...card, answer } : undefined;
	if (card.type !== "takeover" || (card.state !== "requested" && card.state !== "active")) return undefined;
	if (answer === "done") return { ...card, state: "released" };
	// The security check behind the card went away by itself (watchCheck): the screen goes back without the owner.
	if (answer === "cleared") return { ...card, state: "released", cleared: true };
	if (answer === "skip") return { ...card, state: "skipped" };
	return undefined;
}

/** What the bot hears about an answered card. */
export function answerNote(card: OwnerCard): string {
	if (card.type === "question") return `The owner answered your question "${card.question}": ${card.answer}`;
	if (card.cleared)
		return `The security check${card.site ? ` on ${card.site}` : ""} cleared by itself, so your screen came back without the owner. Look at the page again and go on.`;
	return card.state === "released"
		? `The owner finished with your screen ("${card.reason}") and handed control back. Look at the screen again and go on.`
		: `The owner skipped taking control ("${card.reason}"). Go on without it, or tell them what you could not do.`;
}
