// Bots and groups, the board, and memory.
import { AvatarSchema } from "../avatars.ts";
import { CapLimitsSchema } from "./account.ts";
import { ApprovalModeSchema, Id, Lit, ModelRefSchema, NotifySchema, Opt, Time } from "./shared.ts";
import { type Static, Type } from "typebox";

// ─── Bots and groups ────────────────────────────────────────────────────────

export const BotStatusSchema = Lit(["idle", "working", "sleeping"] as const);

export type BotStatus = Static<typeof BotStatusSchema>;

/**
 * The owner's rules for the sites a bot opens and reads (web reads and its browser): with `only`, just those sites
 * (an empty list: none); `never` sites are refused either way. Each is a site name as siteName writes it, and covers
 * its subdomains.
 */
export const SiteRulesSchema = Type.Object({
	only: Opt(Type.Array(Type.String(), { maxItems: 100 })),
	never: Opt(Type.Array(Type.String(), { maxItems: 100 })),
});

export type SiteRules = Static<typeof SiteRulesSchema>;

/** The most sites one list of a bot's site rules holds. */
export const SITE_RULES_MAX = 100;

/**
 * A site as the rules hold it: the host of what was written, in lower case, without "www." ("https://www.Example.com/a"
 * is "example.com"); undefined for text that names no site.
 */
export function siteName(input: string): string | undefined {
	let host = input.trim().toLowerCase();
	if (!host) return undefined;
	try {
		host = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(host) ? host : `https://${host}`).hostname;
	} catch {
		return undefined;
	}
	host = host
		.replace(/^\*\./, "")
		.replace(/^www\./, "")
		.replace(/\.$/, "");
	return /^(?=.{1,253}$)([a-z0-9-]{1,63}\.)+[a-z0-9-]{2,63}$/.test(host) || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)
		? host
		: undefined;
}

export const BotSchema = Type.Object({
	id: Id,
	name: Type.String({ minLength: 1 }),
	/** The one-line "what I'm for" other bots read. */
	purpose: Type.String(),
	instructions: Type.String(),
	instructionsVersion: Type.Number(),
	model: ModelRefSchema,
	avatar: AvatarSchema,
	/** The bot's approval mode, or "default" for the user's. */
	approvals: Type.Union([ApprovalModeSchema, Type.Literal("default")]),
	computerAccess: Type.Boolean(),
	notify: NotifySchema,
	/** Automatic preparation: the bot reads its sources on its own and nudges the owner with prepared work. */
	preparation: Type.Boolean(),
	showTools: Type.Boolean(),
	appIds: Type.Array(Id),
	/** Tools the owner turned off for this bot, by name. */
	disabledTools: Opt(Type.Array(Type.String())),
	/** The bot has a computer of its own instead of its own user on the account's shared computer. */
	privateComputer: Opt(Type.Boolean()),
	/** The owner's rules for the sites it opens and reads; absent: any site. */
	sites: Opt(SiteRulesSchema),
	/** Usage caps on this bot alone; absent: none. */
	caps: Opt(CapLimitsSchema),
	/** It proposes skills from its recent work, as cards the owner saves or dismisses. Off unless turned on. */
	suggestSkills: Opt(Type.Boolean()),
	/** After a task the owner gave, a second look checks it was finished, and the bot goes on when it was not. On unless turned off. */
	finishCheck: Opt(Type.Boolean()),
	/** Example first tasks, shown in its empty chat to put in the message box; absent: general ones. */
	starters: Opt(Type.Array(Type.String({ maxLength: 200 }), { maxItems: 3 })),
	/** When its video of its browser tab started, while one runs. */
	recordingSince: Opt(Time),
	status: BotStatusSchema,
	pinned: Type.Boolean(),
	archived: Type.Boolean(),
	/** The owner paused it: its run was stopped, and nothing new starts until they resume it. Everything is kept. */
	paused: Opt(Type.Boolean()),
	sectionId: Opt(Id),
	unread: Type.Number(),
	needsYou: Type.Boolean(),
	/** The bot that manages this one, when a manager created it or was assigned it. */
	managedBy: Opt(Id),
	/** A Chief of Staff: it gets the management tools, and its avatar wears a star. Only the server sets it. */
	manager: Opt(Type.Boolean()),
	/** The account's main bot (its first), marked in the sidebar. */
	main: Opt(Type.Boolean()),
	/** The bot's latest reply as one plain line, under its name in the sidebar. */
	preview: Opt(Type.String()),
	lastActivityAt: Opt(Time),
	createdAt: Time,
});

export type Bot = Static<typeof BotSchema>;

export const GroupSchema = Type.Object({
	id: Id,
	name: Type.String({ minLength: 1 }),
	memberIds: Type.Array(Id, { minItems: 2, maxItems: 10 }),
	leadId: Id,
	turnBudget: Type.Number(),
	/** A message that names no member goes to the one whose purpose fits it best (a model picks), not to the lead. */
	autoAnswer: Opt(Type.Boolean()),
	pinned: Type.Boolean(),
	unread: Type.Number(),
	needsYou: Type.Boolean(),
	createdAt: Time,
	/** The latest message's text, for the sidebar row. */
	preview: Opt(Type.String()),
});

export type Group = Static<typeof GroupSchema>;

// ─── The board ───────────────────────────────────────────────────────────────

export const TICKET_STATUSES = ["todo", "doing", "blocked", "done"] as const;

export const TicketStatusSchema = Lit(TICKET_STATUSES);

export type TicketStatus = Static<typeof TicketStatusSchema>;

/** A note on a ticket, by the owner or a bot. */
export const TicketCommentSchema = Type.Object({
	author: Type.Union([
		Type.Object({ kind: Type.Literal("owner") }),
		Type.Object({ kind: Type.Literal("bot"), botId: Id }),
	]),
	text: Type.String({ minLength: 1, maxLength: 4_000 }),
	at: Time,
});

/** One piece of work on the account's board, which the owner and their bots move through its columns. */
export const TicketSchema = Type.Object({
	id: Id,
	/** "T-12": how people and bots name it. */
	ref: Type.String(),
	title: Type.String({ minLength: 1, maxLength: 200 }),
	description: Type.String({ maxLength: 10_000 }),
	status: TicketStatusSchema,
	/** The bot working on it; assigning one wakes it with the ticket. */
	assigneeBotId: Opt(Id),
	/** What came of it, once done. */
	result: Opt(Type.String({ maxLength: 4_000 })),
	/** High tickets are handed out first; normal when absent. */
	priority: Opt(Lit(["high", "low"] as const)),
	/** Refs of tickets that must be done first: until they are, a bot it is handed to is not woken for it. */
	waitsOn: Opt(Type.Array(Type.String())),
	createdBy: Type.Union([
		Type.Object({ kind: Type.Literal("owner") }),
		Type.Object({ kind: Type.Literal("bot"), botId: Id }),
	]),
	comments: Type.Array(TicketCommentSchema),
	createdAt: Time,
	updatedAt: Time,
});

export type Ticket = Static<typeof TicketSchema>;

/** A named sidebar section holding bots and groups in order. */
export const SectionSchema = Type.Object({ id: Id, name: Type.String(), itemIds: Type.Array(Id) });

export type Section = Static<typeof SectionSchema>;

export const InstructionsVersionSchema = Type.Object({
	version: Type.Number(),
	text: Type.String(),
	createdAt: Time,
	/** "You", or the bot that made the change ("Updated by <bot>"). */
	author: Type.Union([
		Type.Object({ kind: Type.Literal("user") }),
		Type.Object({ kind: Type.Literal("bot"), botId: Id }),
	]),
});

export type InstructionsVersion = Static<typeof InstructionsVersionSchema>;

export const TemplateSchema = Type.Object({
	id: Id,
	name: Type.String(),
	area: Type.String(),
	description: Type.String(),
	instructions: Type.String(),
	avatar: AvatarSchema,
	connectors: Type.Array(Id),
	routines: Type.Array(Type.Object({ name: Type.String(), prompt: Type.String() })),
	/** Example first tasks for bots made from it (see Bot.starters). */
	starters: Opt(Type.Array(Type.String())),
	/** Bots made from it are a Chief of Staff (see Bot.manager). */
	manager: Opt(Type.Boolean()),
});

export type Template = Static<typeof TemplateSchema>;

// ─── Memory ─────────────────────────────────────────────────────────────────

/** A note the bot no longer sees, kept 30 days so the owner can bring it back, and why it was let go. */
export const NoteLetGoSchema = Type.Object({
	at: Time,
	reason: Lit(["forgotten", "merged", "contradicted", "duplicate", "ended"] as const),
});

export type NoteLetGo = Static<typeof NoteLetGoSchema>;

export const NoteSchema = Type.Object({
	name: Id,
	description: Type.String(),
	type: Lit(["fact", "preference", "decision", "reference"] as const),
	body: Type.String(),
	updatedAt: Time,
	shared: Type.Boolean(),
	/** Written by a run that outside text started or entered. */
	outside: Type.Boolean(),
	/** Written after outside text: the bot does not see it until the owner keeps it. */
	pending: Opt(Type.Boolean()),
	/** Past the index the bot always sees (its newest notes): the bot finds it only by search. */
	searchOnly: Opt(Type.Boolean()),
	/** Its last day (YYYY-MM-DD): after it the bot no longer sees it. */
	endsOn: Opt(Type.String()),
	/** Let go: the bot no longer sees it; the owner can bring it back. */
	letGo: Opt(NoteLetGoSchema),
	/** The owner's own words the note rests on, as they wrote them. */
	quote: Opt(Type.String()),
	/** The site it is about (a host): the bot gets it back when it opens that site. */
	site: Opt(Type.String()),
});

export type Note = Static<typeof NoteSchema>;

/** A message the owner pinned in a bot's chat, with its first words, to find it again. */
export const PinnedMessageSchema = Type.Object({
	entryId: Id,
	/** Its text as one line, cut short. */
	text: Type.String({ maxLength: 300 }),
	/** The owner's own message, not the bot's. */
	mine: Type.Boolean(),
	at: Time,
	pinnedAt: Time,
});

export type PinnedMessage = Static<typeof PinnedMessageSchema>;

/** The most messages pinned in one chat. */
export const PINS_MAX = 20;

export const OpenWorkItemSchema = Type.Object({ id: Id, text: Type.String(), done: Type.Boolean(), createdAt: Time });

export type OpenWorkItem = Static<typeof OpenWorkItemSchema>;
