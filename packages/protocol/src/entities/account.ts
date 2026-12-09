// The account: its settings, sign-in, devices and onboarding.
import { FavoriteModelsSchema, Id, Lit, ModelRefSchema, Opt, Time } from "./shared.ts";
import { type Static, Type } from "typebox";

// ─── Account ────────────────────────────────────────────────────────────────

export const PlanStateSchema = Lit(["none", "trial", "active", "lapsed"] as const);

export type PlanState = Static<typeof PlanStateSchema>;

/** Usage caps on model use, per day and per month, in dollars and in tokens; an absent field is no cap. */
export const CapLimitsSchema = Type.Object({
	dailyUsd: Opt(Type.Number({ minimum: 0, maximum: 1_000_000 })),
	monthlyUsd: Opt(Type.Number({ minimum: 0, maximum: 1_000_000 })),
	dailyTokens: Opt(Type.Number({ minimum: 0, maximum: 1_000_000_000_000 })),
	monthlyTokens: Opt(Type.Number({ minimum: 0, maximum: 1_000_000_000_000 })),
});

export type CapLimits = Static<typeof CapLimitsSchema>;

/**
 * The account's usage caps: on all its bots together, and what a reached cap stops: work nobody is waiting on (the
 * default) or the owner's own messages too.
 */
export const UsageCapsSchema = Type.Object({
	account: Opt(CapLimitsSchema),
	stops: Opt(Type.Union([Type.Literal("unattended"), Type.Literal("everything")])),
});

export type UsageCaps = Static<typeof UsageCapsSchema>;

/** One cap measured against its use this UTC day or month. */
export const CapStateSchema = Type.Object({
	/** "account:day:usd", "bot:<id>:month:tokens": one cap, whatever its limit. */
	id: Type.String(),
	scope: Type.Union([Type.Literal("account"), Type.Literal("bot")]),
	botId: Opt(Type.String()),
	period: Type.Union([Type.Literal("day"), Type.Literal("month")]),
	unit: Type.Union([Type.Literal("usd"), Type.Literal("tokens")]),
	limit: Type.Number(),
	used: Type.Number(),
	percent: Type.Number(),
	warn: Type.Boolean(),
	reached: Type.Boolean(),
	/** When the day or month rolls over and the cap counts from zero again. */
	resetsAt: Type.Number(),
});

export type CapState = Static<typeof CapStateSchema>;

export const AccountSchema = Type.Object({
	id: Id,
	workspaceId: Id,
	name: Type.String(),
	email: Opt(Type.String()),
	/** Lowercase letters, digits and hyphens, 3 to 20 characters; absent until chosen. */
	handle: Opt(Type.String()),
	timeZone: Type.String(),
	plan: PlanStateSchema,
	/** The model new bots start with, chosen by the user. There is no built-in default. */
	defaultModel: Opt(ModelRefSchema),
	/** Helper models the user picked; each falls back to the bot's own model, or `defaultModel` outside a bot. */
	helperModels: Type.Object({
		memory: Opt(ModelRefSchema),
		catchUp: Opt(ModelRefSchema),
		groupJudge: Opt(ModelRefSchema),
		/** Picks which bot a message in a shared chat (a chat app, the account's mail address) is for. */
		router: Opt(ModelRefSchema),
		/** Writes the quick updates sent while a bot works. */
		updates: Opt(ModelRefSchema),
	}),
	favoriteModels: FavoriteModelsSchema,
	/**
	 * Apps on the owner's own computer that bots' screen steps stop in front of, beside the built-in ones (terminals,
	 * system settings, password managers, KnightCode): Windows process names, as keptOutAppName writes them.
	 */
	keptOutApps: Opt(Type.Array(Type.String(), { maxItems: 30 })),
	usageCaps: Opt(UsageCapsSchema),
	/** How every bot talks to the owner: neutral (native, the default), warm, or casual. */
	talkingStyle: Opt(Lit(["native", "warm", "casual"] as const)),
	/** Short updates the app sends in a bot's name while it works (on unless turned off). */
	quickUpdates: Opt(Type.Boolean()),
	createdAt: Time,
});

export type Account = Static<typeof AccountSchema>;

/** The most apps the owner can keep bots out of, beside the built-in ones. */
export const KEPT_OUT_MAX = 30;

/**
 * An app name as the keep-out list holds it: its Windows process name in lower case, without ".exe" ("Slack.exe" is
 * "slack"); undefined for text that cannot be one.
 */
export function keptOutAppName(input: string): string | undefined {
	const name = input
		.trim()
		.toLowerCase()
		.replace(/\.exe$/, "")
		.trim();
	return /^[a-z0-9][a-z0-9 ._+-]{0,63}$/.test(name) ? name : undefined;
}

/** A handle, or the bot part of a bot's email address: lowercase letters, digits and hyphens, 3 to 20 characters. */
export const NAME_PATTERN = /^[a-z0-9-]{3,20}$/;

/** Names no handle or bot address may take. */
export const RESERVED_NAMES: ReadonlySet<string> = new Set([
	"abuse",
	"admin",
	"administrator",
	"billing",
	"help",
	"hostmaster",
	"info",
	"knightcode",
	"mailer-daemon",
	"no-reply",
	"noreply",
	"official",
	"postmaster",
	"root",
	"security",
	"staff",
	"support",
	"system",
	"webmaster",
]);

/** Checks a handle or bot address part against the shape and reserved-name rules. */
export function checkName(name: string): "ok" | "invalid" | "reserved" {
	if (!NAME_PATTERN.test(name)) return "invalid";
	return RESERVED_NAMES.has(name) ? "reserved" : "ok";
}

export const SignInMethodSchema = Type.Object({
	kind: Lit(["github", "google", "email", "passkey"] as const),
	label: Type.String(),
});

export type SignInMethod = Static<typeof SignInMethodSchema>;

export const PasskeySchema = Type.Object({ id: Id, name: Type.String(), createdAt: Time, lastUsedAt: Opt(Time) });

/** A device signed in to the account: "Chrome on Windows", when it signed in and was last used; `current`: this one. */
export const SignedInDeviceSchema = Type.Object({
	id: Id,
	name: Type.String(),
	signedInAt: Time,
	lastSeenAt: Time,
	current: Type.Boolean(),
});

export type SignedInDevice = Static<typeof SignedInDeviceSchema>;

/** A key scripts and other agents reach the account's bots with; only its last four characters show again. */
export const ApiKeySchema = Type.Object({
	id: Id,
	name: Type.String(),
	hint: Type.String(),
	/** "read": list bots, read chats and work. "work": also send work. */
	scope: Type.Union([Type.Literal("read"), Type.Literal("work")]),
	/** What it sends reaches bots as outside text, not as the owner's own words. */
	outside: Type.Boolean(),
	/** The bots it reaches; every bot when absent. */
	bots: Opt(Type.Array(Id)),
	createdAt: Time,
	lastUsedAt: Opt(Time),
});

export type ApiKey = Static<typeof ApiKeySchema>;

/** Work sent to a bot through a key, and what its run said back. */
export const ApiTaskSchema = Type.Object({
	id: Id,
	botId: Id,
	text: Type.String(),
	status: Type.Union([
		Type.Literal("queued"),
		Type.Literal("working"),
		Type.Literal("waiting"),
		Type.Literal("done"),
		Type.Literal("failed"),
	]),
	/** The bot's answer, once done. */
	reply: Opt(Type.String()),
	/** Why it waits (a card for the owner) or failed (paused, a cap reached). */
	note: Opt(Type.String()),
	/** What the bot said while it worked, newest last. */
	progress: Type.Array(Type.String()),
	createdAt: Time,
	updatedAt: Time,
});

export type ApiTask = Static<typeof ApiTaskSchema>;

export type Passkey = Static<typeof PasskeySchema>;

/** A setting a provider needs beside its API key; `name` is the env value it reaches the provider as. */
export const ProviderFieldSchema = Type.Object({ name: Id, label: Type.String(), optional: Opt(Type.Boolean()) });

export type ProviderField = Static<typeof ProviderFieldSchema>;

/** A model provider the user can connect, and whether the cloud holds a working credential for it. */
export const ProviderConnectionSchema = Type.Object({
	provider: Id,
	name: Type.String(),
	kind: Lit(["oauth", "api_key"] as const),
	status: Lit(["connected", "reconnect", "available", "unavailable"] as const),
	/** The provider also has its own sign-in, in the desktop app. */
	signIn: Opt(Type.Boolean()),
	/** That sign-in also works from the website. */
	webSignIn: Opt(Type.Boolean()),
	/** What it needs beside the API key. */
	fields: Opt(Type.Array(ProviderFieldSchema)),
	/** One line shown under the provider, such as how its usage is billed. */
	note: Opt(Type.String()),
});

export type ProviderConnection = Static<typeof ProviderConnectionSchema>;

/** A sign-in running from the website: where to go, what to type there, and whether a code comes back to paste. */
export const SignInStateSchema = Type.Object({
	status: Lit(["idle", "waiting", "connected", "failed"] as const),
	url: Opt(Type.String()),
	code: Opt(Type.String()),
	instructions: Opt(Type.String()),
	needsCode: Opt(Type.Boolean()),
	error: Opt(Type.String()),
});

export type SignInState = Static<typeof SignInStateSchema>;

/** A model the user's connected providers offer. */
export const ModelOptionSchema = Type.Object({
	provider: Id,
	/** The provider's own name, such as "OpenRouter" or a local server's. */
	providerName: Opt(Type.String()),
	/** The account reaches this provider through a sign-in (a subscription), not an API key. */
	signIn: Opt(Type.Boolean()),
	modelId: Id,
	name: Type.String(),
	thinking: Type.Array(Type.String()),
	images: Type.Boolean(),
	/**
	 * Its catalog price in US dollars per million tokens, read and written; absent through a sign-in (the plan pays) and
	 * for a model that costs nothing or whose price is unknown.
	 */
	price: Opt(Type.Object({ input: Type.Number(), output: Type.Number() })),
});

export type ModelOption = Static<typeof ModelOptionSchema>;

export const OnboardingItemSchema = Type.Object({
	id: Lit(["providers", "bot", "app", "approvals", "chat-app"] as const),
	done: Type.Boolean(),
});

export const OnboardingSchema = Type.Object({ items: Type.Array(OnboardingItemSchema) });

export type Onboarding = Static<typeof OnboardingSchema>;
