// Approvals, and automatic preparation (nudges).
import { ApprovalModeSchema, Id, Lit, ModelRefSchema, Opt, Time } from "./shared.ts";
import { type Static, Type } from "typebox";

// ─── Approvals ──────────────────────────────────────────────────────────────

export const ApprovalStateSchema = Lit(["pending", "allowed", "denied", "expired"] as const);

export type ApprovalState = Static<typeof ApprovalStateSchema>;

/**
 * Why an action waits for the owner: their approval mode asks, Auto-Review asked (with its one-sentence reason),
 * outside text (a page, an email, another person) reached the work, the action always asks (a change shown in full),
 * the app's own settings ask before this tool (an Always allow rule lifts that), it is on the Always ask list (`list`,
 * which no Always allow lifts), the routine running only tells the owner what it found (`tell`), one of the owner's
 * rules covers it, or it spends money.
 */
export const ApprovalWhySchema = Type.Object({
	kind: Lit(["mode", "review", "outside", "always", "app", "list", "tell", "spend", "rule"] as const),
	reason: Opt(Type.String()),
});

export type ApprovalWhy = Static<typeof ApprovalWhySchema>;

/** A pending decision on one exact action, consumed once. */
export const ApprovalSchema = Type.Object({
	id: Id,
	botId: Id,
	/** SHA-256 of the canonical action. */
	digest: Type.String(),
	action: Type.Object({
		tool: Type.String(),
		title: Type.String(),
		target: Opt(Type.String()),
		/** The full change, for instruction or model edits. */
		change: Opt(Type.Object({ before: Type.String(), after: Type.String() })),
		spend: Opt(
			Type.Object({ merchant: Type.String(), amount: Type.Number(), currency: Type.String(), item: Type.String() }),
		),
		/** What the action would write, field by field ("Subject: Team sync"), read from its exact payload. */
		details: Opt(Type.Array(Type.Object({ label: Type.String(), value: Type.String() }))),
	}),
	expiresAt: Time,
	state: ApprovalStateSchema,
	why: Opt(ApprovalWhySchema),
	/**
	 * What became of an allowed action: being sent, done, failed, or unknown (cut off mid-send by something that cannot
	 * check whether it went through: it may have run, and is never sent again on its own).
	 */
	outcome: Opt(Lit(["sending", "done", "failed", "unknown"] as const)),
});

export type Approval = Static<typeof ApprovalSchema>;

/**
 * One Always allow, Always ask or Block rule. A tool rule names the tool exactly; a site rule names a site. A tool rule
 * can be narrowed to one target (the recipient, repository, app or site the action names) and to one bot: an Always
 * allow given on a card is narrowed to both, so allowing one email to Dana never lets every bot email anyone.
 */
export const RuleSchema = Type.Object({
	id: Id,
	kind: Lit(["tool", "site"] as const),
	value: Type.String(),
	target: Opt(Type.String()),
	botId: Opt(Id),
});

export type Rule = Static<typeof RuleSchema>;

export const ApprovalSettingsSchema = Type.Object({
	mode: ApprovalModeSchema,
	allow: Type.Array(RuleSchema),
	/** Always asks the owner, in every mode, even when Always allow or a routine's grant would let it run. */
	ask: Opt(Type.Array(RuleSchema)),
	block: Type.Array(RuleSchema),
	reviewer: Opt(ModelRefSchema),
	/** Asked when the reviewer model errors (an outage, a rate limit); without it, such an action asks the owner. */
	reviewerBackup: Opt(Type.Union([ModelRefSchema, Type.Null()])),
	/**
	 * The owner's lasting rules in their own words ("always ask before emailing anyone outside my company"), for every
	 * bot, chat and routine: a rule to ask first or not to act holds in every mode.
	 */
	rules: Opt(Type.String({ maxLength: 4000 })),
});

export type ApprovalSettings = Static<typeof ApprovalSettingsSchema>;

// ─── Automatic preparation (nudges) ─────────────────────────────────────────

/** The account's automatic preparation settings: pause, the notification rule, quiet hours and the monthly allowance. */
export const PreparationSettingsSchema = Type.Object({
	/** "Pause preparation": no source checks, nudges or new checks while true. */
	paused: Type.Boolean(),
	/** What the owner asked their bots to watch for, in their words. */
	rule: Type.String({ maxLength: 2000 }),
	quietHours: Type.Object({
		enabled: Type.Boolean(),
		/** HH:MM in the account's time zone. */
		start: Type.String({ pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" }),
		end: Type.String({ pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" }),
	}),
	/** US dollars a month automatic preparation may spend. */
	allowanceUsd: Type.Number({ minimum: 0, maximum: 1000 }),
});

export type PreparationSettings = Static<typeof PreparationSettingsSchema>;

/** A record prepared work rests on, as it was read. */
export const PreparedSourceSchema = Type.Object({
	sourceId: Type.String(),
	id: Type.String(),
	version: Type.String(),
	label: Type.String(),
	url: Opt(Type.String()),
	checkedAt: Type.String(),
});

/** One matter of work a bot prepared on its own. */
export const PreparedWorkSchema = Type.Object({
	id: Id,
	botId: Id,
	matterKey: Type.String(),
	category: Type.String(),
	title: Type.String(),
	summary: Type.String(),
	benefit: Type.String(),
	delayCost: Type.String(),
	draft: Type.String(),
	unknowns: Type.Array(Type.String()),
	sources: Type.Array(PreparedSourceSchema),
	state: Lit(["open", "offered", "resolved", "dismissed"] as const),
	impact: Lit(["low", "medium", "high"] as const),
	deadline: Type.Union([Type.String(), Type.Null()]),
	nextCheck: Type.Union([Type.String(), Type.Null()]),
	snoozedUntil: Type.Union([Type.String(), Type.Null()]),
	notifiedAt: Type.Union([Type.String(), Type.Null()]),
	feedback: Type.Union([Lit(["useful", "not_useful"] as const), Type.Null()]),
	updatedAt: Type.String(),
});

export type PreparedWork = Static<typeof PreparedWorkSchema>;

/** How far a bot's preparation can read each of its sources now. */
export const SourceCoverageSchema = Type.Object({
	sourceId: Type.String(),
	label: Type.String(),
	status: Lit(["pending", "ready", "partial", "unavailable", "blocked", "paused"] as const),
});

export type SourceCoverage = Static<typeof SourceCoverageSchema>;

/** The owner's answer to prepared work, from a button or their words in chat. */
export const PreparedControlSchema = Type.Union([
	Type.Object({ action: Lit(["dismiss", "handled", "useful", "not_useful"] as const) }),
	Type.Object({ action: Type.Literal("snooze"), minutes: Type.Integer({ minimum: 15, maximum: 10080 }) }),
]);

export type PreparedControl = Static<typeof PreparedControlSchema>;
