import { RoutineColorSchema } from "../routine-colors.ts";
import { Id, Lit, ModelRefSchema, Opt, Time } from "./shared.ts";
import { type Static, Type } from "typebox";

export const GrantSchema = Type.Object(
	{
		actions: Type.Array(Type.String()),
		targets: Type.Array(Type.String()),
		limits: Type.Object({ perDay: Opt(Type.Number()), perRun: Opt(Type.Number()) }),
	},
	{ description: "What a routine may do when outside text starts its run." },
);

export type Grant = Static<typeof GrantSchema>;

/**
 * An event trigger's words: when set, an event starts the routine only when its title or text holds one of them (any
 * case). An event without one starts nothing and uses no model.
 */
const TriggerWords = Opt(Type.Array(Type.String({ minLength: 1, maxLength: 100 }), { maxItems: 20 }));

export const TriggerSchema = Type.Union([
	Type.Object(
		{ kind: Type.Literal("schedule"), cron: Opt(Type.String()), at: Opt(Time), timeZone: Type.String() },
		{ description: "A cron expression, or one firing at `at` (a reminder)." },
	),
	Type.Object({
		kind: Type.Literal("github"),
		repo: Type.String(),
		events: Type.Array(Type.String()),
		branch: Opt(Type.String()),
		users: Opt(Type.Array(Type.String())),
		words: TriggerWords,
	}),
	Type.Object({
		kind: Type.Literal("slack"),
		channel: Opt(Type.String()),
		match: Lit(["mention", "keyword", "reaction", "any"] as const),
		keyword: Opt(Type.String()),
		emoji: Opt(Type.String()),
		ownReactionsOnly: Opt(Type.Boolean()),
		bots: Opt(
			Lit(["ignore", "include", "act"] as const, {
				description:
					"Posts by other bots (alerts, CI, other apps): ignored (the default), handed over with the next person's message, or each one acted on. The app's own posts never fire anything.",
			}),
		),
		words: TriggerWords,
	}),
	Type.Object({
		kind: Type.Literal("email"),
		from: Opt(Type.String()),
		allowUnauthenticated: Opt(Type.Boolean()),
		words: TriggerWords,
	}),
	Type.Object({ kind: Type.Literal("composio"), appId: Id, event: Type.String(), words: TriggerWords }),
	Type.Object(
		{
			kind: Type.Literal("webhook"),
			id: Opt(Id),
			eventType: Opt(Type.String({ minLength: 1, maxLength: 256 })),
			filters: Opt(
				Type.Array(
					Type.Object(
						{ path: Type.String({ minLength: 1, maxLength: 200 }), equals: Type.String({ maxLength: 500 }) },
						{ additionalProperties: false },
					),
					{ maxItems: 20 },
				),
			),
			words: TriggerWords,
		},
		{
			additionalProperties: false,
			description:
				"The secret URL exists only in `mintWebhook`'s response, never in a stored routine. `eventType`: only requests of that type fire it (the body's `type`, or the sender's event header); `filters`: only requests whose body has each value at its path (`data.environment`, or a JSON pointer such as `/data/environment`).",
		},
	),
	Type.Object({
		kind: Type.Literal("watch"),
		target: Lit(["connector", "file", "command"] as const),
		source: Type.String(),
		everyMinutes: Type.Number({ minimum: 5 }),
		postNoChanges: Type.Boolean(),
	}),
]);

export type Trigger = Static<typeof TriggerSchema>;

export type TriggerKind = Trigger["kind"];

export const RoutineChainSchema = Type.Object(
	{
		readFrom: Opt(Type.Array(Id, { maxItems: 5 })),
		after: Opt(Type.Array(Id, { maxItems: 5 })),
		handTo: Opt(
			Type.Union([Type.Object({ botId: Id }), Type.Object({ groupId: Id })], {
				description: "Where a report goes on to: another bot's chat, or a group chat the routine's bot is in.",
			}),
		),
	},
	{
		description:
			"How a routine works with others: it reads their latest reports, runs after they finish, or hands its report to another bot.",
	},
);

export type RoutineChain = Static<typeof RoutineChainSchema>;

export const RoutineWatchSchema = Type.Object(
	{
		kind: Lit(["page", "feed", "price"] as const),
		url: Type.String({ maxLength: 2048 }),
		selector: Opt(
			Type.String({ maxLength: 200, description: "One part of the page: #id, .class, tag, tag#id or tag.class." }),
		),
	},
	{
		description:
			"Something a routine watches before it wakes the bot: a public page (or one part of it), a feed, or a price.",
	},
);

export type RoutineWatch = Static<typeof RoutineWatchSchema>;

export const RoutineSchema = Type.Object({
	id: Id,
	botId: Id,
	name: Type.String({ minLength: 1 }),
	prompt: Type.String(),
	triggers: Type.Array(TriggerSchema),
	grant: GrantSchema,
	active: Type.Boolean(),
	color: Opt(
		Type.With(RoutineColorSchema, {
			description: "Its colour on the calendar; a new routine takes the account's least-used one (freeRoutineColor).",
		}),
	),
	model: Opt(ModelRefSchema),
	note: Opt(
		Type.String({
			description: "Kept from an import: the trigger descriptions the recipe had no field for.",
		}),
	),
	lastRunAt: Opt(Time),
	nextRunAt: Opt(Time),
	updatedAt: Opt(
		Type.With(Time, {
			description: "When it last changed: a save sends it back as ifUpdatedAt, and a newer copy refuses the save.",
		}),
	),
	madeByBot: Opt(
		Type.Boolean({
			description: "The bot scheduled it itself (my_routines); it may change or cancel only these.",
		}),
	),
	endsAt: Opt(Type.With(Time, { description: "No run starts after this time; the routine then turns itself off." })),
	until: Opt(
		Type.String({
			maxLength: 500,
			description:
				'An outcome in the owner\'s words ("until the order ships"): once it is reached, the bot ends the routine.',
		}),
	),
	tellOnly: Opt(
		Type.Boolean({
			description: "Its runs only tell the owner what they found: every action asks first, in any mode.",
		}),
	),
	whenBusy: Opt(
		Lit(["alongside", "wait"] as const, {
			description:
				'When it comes due while the bot is busy: "wait" behind the work under way; beside it (the default) otherwise.',
		}),
	),
	ended: Opt(
		Type.String({
			description: "Why it ended, once it has: its end date passed, or the bot reached its outcome.",
		}),
	),
	lastCheck: Opt(
		Type.Object(
			{
				value: Type.String({ maxLength: 500 }),
				summary: Opt(Type.String({ maxLength: 500 })),
				source: Opt(Type.String({ maxLength: 2048 })),
				at: Time,
			},
			{
				description:
					"What its latest run checked, which the next run compares with: the value, what it means, where it came from.",
			},
		),
	),
	chain: Opt(Type.With(RoutineChainSchema, { description: "Its links to other routines and bots." })),
	watch: Opt(
		Type.With(RoutineWatchSchema, {
			description: "A scheduled run wakes the bot only when this changed since the last check.",
		}),
	),
});

export type Routine = Static<typeof RoutineSchema>;

export const RunStatusSchema = Lit(["queued", "running", "succeeded", "failed", "stopped"] as const);

export type RunStatus = Static<typeof RunStatusSchema>;

export const RunSchema = Type.Object({
	id: Id,
	botId: Id,
	routineId: Opt(Id),
	title: Type.String(),
	startedBy: Lit(["user", "routine", "email", "webhook", "channel", "bot"] as const),
	status: RunStatusSchema,
	startedAt: Time,
	endedAt: Opt(Time),
	summary: Opt(Type.String()),
	late: Opt(Type.Boolean({ description: "A catch-up run started after its scheduled time." })),
	costUsd: Opt(Type.Number()),
});

export type Run = Static<typeof RunSchema>;
