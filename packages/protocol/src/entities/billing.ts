import { PlanStateSchema } from "./account.ts";
import { Id, Lit, ModelRefSchema, Opt, Time } from "./shared.ts";
import { type Static, Type } from "typebox";

/** Vault metadata. The value is write-only and appears in no response. */
export const VaultItemSchema = Type.Object({
	id: Id,
	kind: Lit(["api", "login", "env"] as const),
	name: Type.String({ minLength: 1 }),
	origin: Opt(Type.String()),
	injection: Opt(Lit(["bearer", "header", "basic"] as const)),
	header: Opt(Type.String()),
	/** A login's field names (never their values), so a bot knows what it can fill: "username", "password", "member id". */
	fields: Opt(Type.Array(Type.String())),
	/** Other sites a login may fill on (a single sign-on page), each allowed by the owner. */
	alsoOrigins: Opt(Type.Array(Type.String())),
	createdAt: Time,
});

export type VaultItem = Static<typeof VaultItemSchema>;

export const UsageRowSchema = Type.Object({
	botId: Id,
	routineId: Opt(Id),
	model: ModelRefSchema,
	runs: Type.Number(),
	inputTokens: Type.Number(),
	outputTokens: Type.Number(),
	/** The provider's cost as reported; the user pays the provider, not KnightCode. */
	costUsd: Type.Number(),
	day: Type.String(),
});

export type UsageRow = Static<typeof UsageRowSchema>;

export const MaintenanceActionSchema = Lit(["stop", "update", "recover", "reset"] as const);

export type MaintenanceAction = Static<typeof MaintenanceActionSchema>;

export const SignInSchema = Type.Object({
	site: Type.String(),
	at: Time,
	how: Lit(["login", "owner", "typed"] as const),
});

export type SignIn = Static<typeof SignInSchema>;

export const ComputerStateSchema = Type.Object({
	status: Lit(["off", "starting", "awake", "saving", "sleeping", "restoring", "maintenance", "error"] as const),
	lastSavedAt: Opt(Time),
	generation: Opt(Type.Number()),
	screens: Type.Array(Type.Object({ botId: Id, controller: Lit(["bot", "user", "none"] as const) })),
	job: Opt(Type.Object({ action: MaintenanceActionSchema, step: Opt(Type.String()) })),
	hoursUsed: Type.Number(),
	hoursIncluded: Type.Number(),
});

export type ComputerState = Static<typeof ComputerStateSchema>;

/** The chat apps linked by a code from Settings, beside Telegram. */
export const ChatAppIdSchema = Lit(["discord", "whatsapp", "teams", "googlechat", "imessage"] as const);

export type ChatAppId = Static<typeof ChatAppIdSchema>;

export const ChannelLinkSchema = Type.Object({
	id: Id,
	channel: Lit(["telegram", "slack", "email", "discord", "whatsapp", "teams", "googlechat", "imessage"] as const),
	/** The bot the conversation is pinned to; absent when it is shared by every bot and each message is routed. */
	botId: Opt(Id),
	externalId: Type.String(),
	label: Type.String(),
	/** For group conversations. */
	mode: Opt(Lit(["mentions", "listen"] as const)),
	rules: Opt(Type.String()),
	createdAt: Time,
});

export type ChannelLink = Static<typeof ChannelLinkSchema>;

export const ChannelsSchema = Type.Object({
	links: Type.Array(ChannelLinkSchema),
	slackInstalled: Type.Boolean(),
	/** The chat apps set up on this site: each one's name and where its link code is sent. */
	chatApps: Opt(Type.Array(Type.Object({ id: ChatAppIdSchema, name: Type.String(), how: Type.String() }))),
	/** The owner's iMessage line when connected: a Photon project (its id in `url`) or BlueBubbles on their Mac. */
	imessage: Opt(Type.Object({ via: Lit(["photon", "bluebubbles"] as const), url: Type.String() })),
	/** The account's one mail address (its handle at the mail domain), when it has a handle. Every bot sends from it. */
	address: Opt(Type.String()),
});

export type Channels = Static<typeof ChannelsSchema>;

export const ReceiptSchema = Type.Object({
	id: Id,
	at: Time,
	amount: Type.Number(),
	/** The payment processor's actual fee, deducted before credits are converted. */
	fee: Type.Number(),
	credited: Type.Number(),
});

export type Receipt = Static<typeof ReceiptSchema>;

export const BillingSchema = Type.Object({
	plan: PlanStateSchema,
	trialEndsAt: Opt(Time),
	renewsAt: Opt(Time),
	/** Set once the plan is cancelled: the day it ends instead of renewing. */
	endsAt: Opt(Time),
	computerHours: Type.Object({ used: Type.Number(), included: Type.Number() }),
	storage: Type.Object({ usedBytes: Type.Number(), includedBytes: Type.Number() }),
	credits: Type.Number(),
	spendingLimit: Type.Union([Type.Number(), Type.Null()]),
	autoTopUp: Type.Object({ enabled: Type.Boolean(), threshold: Opt(Type.Number()), amount: Opt(Type.Number()) }),
	receipts: Type.Array(ReceiptSchema),
});

export type Billing = Static<typeof BillingSchema>;

export const SpendLimitSchema = Type.Object({ botId: Id, perPurchase: Type.Number(), perMonth: Type.Number() });

export type SpendLimit = Static<typeof SpendLimitSchema>;

export const PaymentsSchema = Type.Object({
	available: Type.Boolean(),
	linked: Type.Boolean(),
	limits: Type.Array(SpendLimitSchema),
});

export type Payments = Static<typeof PaymentsSchema>;

export const FinanceSchema = Type.Object({
	available: Type.Boolean(),
	accounts: Type.Array(
		Type.Object({
			id: Id,
			name: Type.String(),
			type: Lit(["bank", "card", "loan", "brokerage"] as const),
			mask: Type.String(),
			balance: Type.Number(),
			currency: Type.String(),
		}),
	),
});

export type Finance = Static<typeof FinanceSchema>;

export const HomeRoutingSchema = Type.Object({
	enabled: Type.Boolean(),
	route: Lit(["desktop", "tailscale"] as const),
	failClosed: Type.Boolean(),
	allowedPrivateHosts: Type.Array(Type.String()),
});

export type HomeRouting = Static<typeof HomeRoutingSchema>;

/**
 * What the owner's devices are told about, by kind, on top of each bot's own notification level: a bot that needs
 * them (approvals, questions, sign-ins), its replies, routines (their reports, one paused after failures), work
 * preparation got ready, and a bot that stopped making progress. `previews` shows what it is about in the
 * notification, not only the bot's name.
 */
export const NotificationChoicesSchema = Type.Object({
	needsYou: Type.Boolean(),
	replies: Type.Boolean(),
	routines: Type.Boolean(),
	prepared: Type.Boolean(),
	problems: Type.Boolean(),
	previews: Type.Boolean(),
});

export type NotificationChoices = Static<typeof NotificationChoicesSchema>;

export const TailscaleSchema = Type.Object({
	joined: Type.Boolean(),
	hasKey: Type.Boolean(),
	exitNode: Opt(Type.String()),
});

export type Tailscale = Static<typeof TailscaleSchema>;

/** One line of the account's security log. Never holds a secret's value. */
export const SecurityEventSchema = Type.Object({
	id: Id,
	at: Time,
	kind: Lit(["sign-in", "vault", "app", "approvals", "provider", "coding", "data", "api-key"] as const),
	text: Type.String(),
	botId: Opt(Id),
});

export type SecurityEvent = Static<typeof SecurityEventSchema>;

/** An OpenAI-compatible model server on the owner's own computer, reached through the desktop app. */
export const LocalModelServerSchema = Type.Object({
	id: Id,
	name: Type.String({ minLength: 1 }),
	/** Its address as the owner's computer reaches it, such as http://localhost:11434/v1. */
	url: Type.String({ minLength: 1 }),
	/** The models the owner chose to offer to bots. */
	models: Type.Array(Type.String({ minLength: 1 })),
	/** Those of them that read images (a server does not say, so the owner marks them); the rest are text only. */
	vision: Opt(Type.Array(Type.String({ minLength: 1 }))),
	/** How much text a model here can take at once, in tokens. */
	contextWindow: Type.Number(),
	hasKey: Type.Boolean(),
});

export type LocalModelServer = Static<typeof LocalModelServerSchema>;

export const LocalModelsSchema = Type.Object({
	servers: Type.Array(LocalModelServerSchema),
	/** Whether the desktop app is open and linked right now: local models answer only while it is. */
	desktopOnline: Type.Boolean(),
});

export type LocalModels = Static<typeof LocalModelsSchema>;

/** Coding runs: the model they use, and the GitHub App's installations on this account. */
export const CodingSettingsSchema = Type.Object({
	/** The model coding runs use; unset, each bot's own model. */
	model: Opt(ModelRefSchema),
	/** Providers this account signed in to (subscriptions): the ones a coding run can use. */
	signedIn: Type.Array(Type.String()),
	/** Where to install the GitHub App; absent when this server has no app. */
	installUrl: Opt(Type.String()),
	/** Whether this account signed in with GitHub, which is how an installation finds its account. */
	githubLinked: Type.Boolean(),
	installations: Type.Array(
		Type.Object({
			id: Type.String(),
			account: Type.String(),
			organization: Type.Boolean(),
			/** Every repository, or the ones chosen on GitHub. */
			repositories: Lit(["all", "selected"] as const),
			manageUrl: Type.String(),
		}),
	),
});

export type CodingSettings = Static<typeof CodingSettingsSchema>;

export const OnePasswordSchema = Type.Object({
	connected: Type.Boolean(),
	account: Opt(Type.String()),
	/** False while the service cannot connect 1Password at all: the screen then says so and offers no Connect. */
	available: Opt(Type.Boolean()),
});

export type OnePassword = Static<typeof OnePasswordSchema>;
