import { ApprovalModeSchema, Id, Lit, ModelRefSchema, Opt, Time } from "./shared.ts";
import { type Static, Type } from "typebox";

export const ApprovalStateSchema = Lit(["pending", "allowed", "denied", "expired"] as const);

export type ApprovalState = Static<typeof ApprovalStateSchema>;

export const ApprovalWhySchema = Type.Object(
	{
		kind: Lit(["mode", "review", "outside", "always", "app", "list", "tell", "spend", "rule"] as const),
		reason: Opt(Type.String()),
	},
	{
		description:
			"Why an action waits for the owner: their approval mode asks, Auto-Review asked (with its one-sentence reason), outside text (a page, an email, another person) reached the work, the action always asks (a change shown in full), the app's own settings ask before this tool (an Always allow rule lifts that), it is on the Always ask list (`list`, which no Always allow lifts), the routine running only tells the owner what it found (`tell`), one of the owner's rules covers it, or it spends money.",
	},
);

export type ApprovalWhy = Static<typeof ApprovalWhySchema>;

export const ApprovalSchema = Type.Object(
	{
		id: Id,
		botId: Id,
		digest: Type.String({ description: "SHA-256 of the canonical action." }),
		action: Type.Object({
			tool: Type.String(),
			title: Type.String(),
			target: Opt(Type.String()),
			change: Opt(
				Type.Object(
					{ before: Type.String(), after: Type.String() },
					{ description: "The full change, for instruction or model edits." },
				),
			),
			spend: Opt(
				Type.Object({ merchant: Type.String(), amount: Type.Number(), currency: Type.String(), item: Type.String() }),
			),
			details: Opt(
				Type.Array(Type.Object({ label: Type.String(), value: Type.String() }), {
					description:
						'What the action would write, field by field ("Subject: Team sync"), read from its exact payload.',
				}),
			),
		}),
		expiresAt: Time,
		state: ApprovalStateSchema,
		why: Opt(ApprovalWhySchema),
		outcome: Opt(
			Lit(["sending", "done", "failed", "unknown"] as const, {
				description:
					"What became of an allowed action: being sent, done, failed, or unknown (cut off mid-send by something that cannot check whether it went through: it may have run, and is never sent again on its own).",
			}),
		),
	},
	{ description: "A pending decision on one exact action, consumed once." },
);

export type Approval = Static<typeof ApprovalSchema>;

export const RuleSchema = Type.Object(
	{
		id: Id,
		kind: Lit(["tool", "site"] as const),
		value: Type.String(),
		target: Opt(Type.String()),
		botId: Opt(Id),
	},
	{
		description:
			"One Always allow, Always ask or Block rule. A tool rule names the tool exactly; a site rule names a site. A tool rule can be narrowed to one target (the recipient, repository, app or site the action names) and to one bot: an Always allow given on a card is narrowed to both, so allowing one email to Dana never lets every bot email anyone.",
	},
);

export type Rule = Static<typeof RuleSchema>;

export const ApprovalSettingsSchema = Type.Object({
	mode: ApprovalModeSchema,
	allow: Type.Array(RuleSchema),
	ask: Opt(
		Type.Array(RuleSchema, {
			description:
				"Always asks the owner, in every mode, even when Always allow or a routine's grant would let it run.",
		}),
	),
	block: Type.Array(RuleSchema),
	reviewer: Opt(ModelRefSchema),
	reviewerBackup: Opt(
		Type.Union([ModelRefSchema, Type.Null()], {
			description:
				"Asked when the reviewer model errors (an outage, a rate limit); without it, such an action asks the owner.",
		}),
	),
	rules: Opt(
		Type.String({
			maxLength: 4000,
			description:
				'The owner\'s lasting rules in their own words ("always ask before emailing anyone outside my company"), for every bot, chat and routine: a rule to ask first or not to act holds in every mode.',
		}),
	),
});

export type ApprovalSettings = Static<typeof ApprovalSettingsSchema>;

export const PreparationSettingsSchema = Type.Object(
	{
		paused: Type.Boolean({
			description: '"Pause preparation": no source checks, nudges or new checks while true.',
		}),
		rule: Type.String({
			maxLength: 2000,
			description: "What the owner asked their bots to watch for, in their words.",
		}),
		quietHours: Type.Object({
			enabled: Type.Boolean(),
			start: Type.String({
				pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$",
				description: "HH:MM in the account's time zone.",
			}),
			end: Type.String({ pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" }),
		}),
		allowanceUsd: Type.Number({
			minimum: 0,
			maximum: 1000,
			description: "US dollars a month automatic preparation may spend.",
		}),
	},
	{
		description:
			"The account's automatic preparation settings: pause, the notification rule, quiet hours and the monthly allowance.",
	},
);

export type PreparationSettings = Static<typeof PreparationSettingsSchema>;

export const PreparedSourceSchema = Type.Object(
	{
		sourceId: Type.String(),
		id: Type.String(),
		version: Type.String(),
		label: Type.String(),
		url: Opt(Type.String()),
		checkedAt: Type.String(),
	},
	{ description: "A record prepared work rests on, as it was read." },
);

export const PreparedWorkSchema = Type.Object(
	{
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
	},
	{ description: "One matter of work a bot prepared on its own." },
);

export type PreparedWork = Static<typeof PreparedWorkSchema>;

export const SourceCoverageSchema = Type.Object(
	{
		sourceId: Type.String(),
		label: Type.String(),
		status: Lit(["pending", "ready", "partial", "unavailable", "blocked", "paused"] as const),
	},
	{ description: "How far a bot's preparation can read each of its sources now." },
);

export type SourceCoverage = Static<typeof SourceCoverageSchema>;

export const PreparedControlSchema = Type.Union(
	[
		Type.Object({ action: Lit(["dismiss", "handled", "useful", "not_useful"] as const) }),
		Type.Object({ action: Type.Literal("snooze"), minutes: Type.Integer({ minimum: 15, maximum: 10080 }) }),
	],
	{ description: "The owner's answer to prepared work, from a button or their words in chat." },
);

export type PreparedControl = Static<typeof PreparedControlSchema>;
