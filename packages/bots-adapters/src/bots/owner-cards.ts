// Cards that wait for the owner, from any process: ask_owner and request_takeover's edges (the chat shows the card, the
// owner's devices and waiting chat apps hear of it, a takeover keeps the computer awake) and the owner's answer from
// either socket (or a typed reply to an open question), which clears the inbox item, lets the computer go and tells the
// bot. A takeover's hold lasts as long as the request does. A takeover is refused for a site that blocks bots and for a
// second ask about one site in a task; one for a security check hands the screen back by itself once the check is gone.
import { meta, ownerSpokeAt, setMeta } from "@knightcode/bots-core/bots";
import { blockedAdvice, otherRoutesHint } from "@knightcode/bots-core/computers";
import { answeredCard, answerNote, ownerCardTools } from "@knightcode/bots-core/inbox";
import { cardAnswerNote, hostEntries, patchCard } from "@knightcode/bots-core/threads";
import type { Card } from "@knightcode/bots-protocol";
import type { Database } from "@knightcode/bots-ports";
import type { ToolRegistration } from "@knightcode/durable";
import { type BotActionsConfig, cardsChanged } from "./actions.ts";
import { botComputerName, LAST_PAGE_KEY } from "./bot-computer.ts";
import { tellWaitingChats } from "./channels.ts";
import { acquireComputer, type BotComputersConfig, computerLook, handBackControl, releaseHold } from "./computers.ts";
import { type BotInboxConfig, needsYouChanged, notifyOwner, resolveInboxItem } from "./inbox.ts";

/** How long a takeover request keeps the computer awake for the owner to come to it. */
const TAKEOVER_HOLD_MS = 30 * 60_000;

/** ask_owner and request_takeover for one bot; a takeover holds its computer when it has one. */
export function ownerCards(
	actions: BotActionsConfig,
	computers: BotComputersConfig | undefined,
	accountId: string,
	botId: string,
): ToolRegistration[] {
	const { database } = actions;
	return ownerCardTools({
		database,
		accountId,
		botId,
		waiting: (title, typed) => ownerWaits(actions, accountId, botId, title, typed),
		takeoverRequested: async () => {
			if (computers)
				await holdForTakeover(computers, database, accountId, botId).catch((error: unknown) =>
					console.error(`bot ${botId}: takeover hold`, error),
				);
		},
		...(computers
			? {
					beforeTakeover: () => lookBeforeTakeover(computers, database, accountId, botId),
					watchCheck: (entryId: string, site: string) => {
						if (!actions.tellBot) return;
						const config: OwnerAnswerConfig = {
							database,
							inbox: {
								pool: actions.pool,
								database,
								jobs: actions.jobs,
								...(actions.push ? { push: actions.push } : {}),
							},
							computers,
							tellBot: actions.tellBot,
						};
						void watchCheck(config, computers, accountId, botId, entryId).catch((error: unknown) =>
							console.error(`bot ${botId}: watching the check on ${site}`, error),
						);
					},
				}
			: {}),
	});
}

/** How often the page behind a check card is looked at, and for how long (after that the owner's Done is the way). */
export const CHECK_POLL_MS = 2_500;
export const CHECK_WATCH_MS = 20 * 60_000;

/**
 * Before a takeover: a site that blocks bots is refused (no one can pass a block), and so is a second ask about the
 * same site in this task (since the owner's latest message). Otherwise the site and whether its page shows a check.
 */
async function lookBeforeTakeover(
	computers: BotComputersConfig,
	database: Database,
	accountId: string,
	botId: string,
): Promise<{ refused?: string; site?: string; check?: boolean }> {
	const page = await computerLook(computers, await botComputerName(database, accountId, botId), botId).catch(
		() => undefined,
	);
	const url = page?.url ?? (await database.account(accountId, (sql) => meta(sql, botId, LAST_PAGE_KEY))) ?? undefined;
	const site = siteOf(url);
	if (!site) return {};
	if (page?.blocked)
		return { refused: `Not asked: ${site} refuses automated visitors (${page.blocked}). ${blockedAdvice(page.url)}` };
	// The task began with the owner's latest message, which lives in the transcript, not among these entries: its time
	// is the boundary.
	const { entries, since } = await database.account(accountId, async (sql) => ({
		entries: await hostEntries(sql, botId),
		since: await ownerSpokeAt(sql, botId),
	}));
	let asked = false;
	for (let index = entries.length - 1; index >= 0; index--) {
		const entry = entries[index]!;
		if (entry.kind === "message" && entry.role === "user") break;
		if (since !== undefined && entry.createdAt < since) break;
		if (entry.kind === "card" && entry.card.type === "takeover" && entry.card.site === site) {
			asked = true;
			break;
		}
	}
	if (asked)
		return {
			refused: `Not asked: you already asked the owner about ${site} in this task. Do not ask again. ${otherRoutesHint(url)} If none fits, tell the owner in one line what you could not do there.`,
		};
	return { site, check: Boolean(page?.challenge) };
}

/**
 * Watches the page behind a check card: once the check is gone (two clear looks in a row, so a page swapping documents
 * is not taken for the end of it) and the card still waits, the screen goes back to the bot without the owner.
 */
async function watchCheck(
	config: OwnerAnswerConfig,
	computers: BotComputersConfig,
	accountId: string,
	botId: string,
	entryId: string,
	clock: { now(): number; sleep(ms: number): Promise<void> } = {
		now: Date.now,
		sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms).unref?.()),
	},
): Promise<void> {
	const until = clock.now() + CHECK_WATCH_MS;
	const waits = async () => {
		const entries = await config.database.account(accountId, (sql) => hostEntries(sql, botId));
		const card = entries.find((entry) => entry.kind === "card" && entry.id === entryId);
		return (
			card?.kind === "card" &&
			card.card.type === "takeover" &&
			(card.card.state === "requested" || card.card.state === "active")
		);
	};
	let clear = 0;
	while (clock.now() < until) {
		await clock.sleep(CHECK_POLL_MS);
		if (!(await waits())) return;
		const page = await computerLook(computers, await botComputerName(config.database, accountId, botId), botId).catch(
			() => undefined,
		);
		clear = page && !page.challenge && !page.blocked ? clear + 1 : 0;
		if (clear >= 2) {
			await answerOwnerCard(config, accountId, botId, entryId, "cleared");
			return;
		}
	}
}

const siteOf = (url: string | undefined) => {
	try {
		return url && /^https?:/.test(url) ? new URL(url).hostname.replace(/^www\./, "") : undefined;
	} catch {
		return undefined;
	}
};

/**
 * A card now waits for the owner: the chat shows it, their devices and a chat app waiting on the bot (which cannot show
 * the card) hear of it. `typed`: the card can also be answered by replying in the chat.
 */
export async function ownerWaits(
	actions: BotActionsConfig,
	accountId: string,
	botId: string,
	title: string,
	typed: boolean,
): Promise<void> {
	await needsYouChanged(actions, accountId, [botId]);
	await cardsChanged(actions.pool, botId);
	await notifyOwner(actions, accountId, botId, "input", title);
	if (actions.channels) await tellWaitingChats(actions.database, actions.channels, accountId, botId, title, typed);
}

/** Keeps the bot's computer awake while a takeover request waits (replacing an earlier request's hold). */
async function holdForTakeover(
	computers: BotComputersConfig,
	database: Database,
	accountId: string,
	botId: string,
): Promise<void> {
	await releaseTakeover(computers, database, accountId, botId);
	const computer = await botComputerName(database, accountId, botId);
	const held = await acquireComputer(computers, computer, botId, "run", TAKEOVER_HOLD_MS);
	if (!("holdId" in held)) return;
	await database.account(accountId, (sql) =>
		setMeta(sql, accountId, botId, "takeover_hold", JSON.stringify({ computer, holdId: held.holdId })),
	);
}

/** Lets go of the computer a takeover request held, if any. */
export async function releaseTakeover(
	computers: BotComputersConfig,
	database: Database,
	accountId: string,
	botId: string,
): Promise<void> {
	const raw = await database.account(accountId, async (sql) => {
		const value = await meta(sql, botId, "takeover_hold");
		if (value) await setMeta(sql, accountId, botId, "takeover_hold", "");
		return value;
	});
	if (!raw) return;
	const { computer, holdId } = JSON.parse(raw) as { computer: string; holdId: string };
	await releaseHold(computers, computer, holdId).catch(() => undefined);
}

/** What answering an owner card runs on. */
export interface OwnerAnswerConfig {
	database: Database;
	inbox: BotInboxConfig;
	computers?: BotComputersConfig;
	/** The note the bot goes on with, as a follow-up input after a card. */
	tellBot(accountId: string, botId: string, note: string, requestId: string): Promise<void>;
}

/** The owner answers a question card or a takeover request of `botId`; the bot goes on with the answer. */
export async function answerOwnerCard(
	config: OwnerAnswerConfig,
	accountId: string,
	botId: string,
	entryId: string,
	value: string,
): Promise<void> {
	// Decided under the card's row lock, so a second answer from another device finds it answered.
	const answered = await config.database.account(accountId, (sql) =>
		patchCard(sql, botId, entryId, (card) => answeredCard(card, value)),
	);
	if (!answered) return;
	if (answered.type === "takeover" && config.computers) {
		await releaseTakeover(config.computers, config.database, accountId, botId);
		// Answered from the chat card too, not only the full view's "I'm done": the bot gets its screen back.
		await handBackControl(config.computers, await botComputerName(config.database, accountId, botId), botId);
	}
	await resolveInboxItem(config.inbox, accountId, { entryId });
	await cardsChanged(config.inbox.pool, botId);
	await config.tellBot(accountId, botId, cardAnswerNote(answerNote(answered)), `card:${crypto.randomUUID()}`);
}

/** The owner typed a reply: it answers the bot's open questions, whose cards show it and leave the inbox. */
export async function answerOpenQuestions(
	config: OwnerAnswerConfig,
	accountId: string,
	botId: string,
	text: string,
): Promise<void> {
	const answer = (card: Card) => (card.type === "question" ? answeredCard(card, text) : undefined);
	const answered = await config.database.account(accountId, async (sql) => {
		const ids: string[] = [];
		for (const entry of await hostEntries(sql, botId))
			if (entry.kind === "card" && answer(entry.card) && (await patchCard(sql, botId, entry.id, answer)))
				ids.push(entry.id);
		return ids;
	});
	for (const entryId of answered) await resolveInboxItem(config.inbox, accountId, { entryId });
	if (answered.length > 0) await cardsChanged(config.inbox.pool, botId);
}
