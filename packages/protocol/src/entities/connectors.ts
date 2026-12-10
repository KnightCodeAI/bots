// Connectors and skills, pages, and the inbox and tasks.
import { Id, Json, Lit, Opt, PermissionLevelSchema, Time } from "./shared.ts";
import { type Static, Type } from "typebox";

// ─── Connectors and skills ──────────────────────────────────────────────────

export const CATALOG_CATEGORIES = [
	"developer",
	"productivity",
	"google-workspace",
	"microsoft-365",
	"crm-sales",
	"marketing-social",
	"seo",
	"support",
	"hr",
	"finance",
	"data",
] as const;

export const CatalogCategorySchema = Lit(CATALOG_CATEGORIES);

export type CatalogCategory = Static<typeof CatalogCategorySchema>;

export const ConnectorPermissionsSchema = Type.Object({
	reads: PermissionLevelSchema,
	writes: PermissionLevelSchema,
	tools: Type.Record(Type.String(), PermissionLevelSchema),
});

export type ConnectorPermissions = Static<typeof ConnectorPermissionsSchema>;

export const ServerHealthSchema = Type.Object({
	status: Lit(["ok", "error", "signin"] as const),
	checkedAt: Time,
	toolCount: Opt(Type.Number()),
	error: Opt(Type.String()),
	/** Calls in a row that could not reach the server; it counts as down from the second. */
	failures: Opt(Type.Number()),
});

export type ServerHealth = Static<typeof ServerHealthSchema>;

/** How KnightCode signs in to a server the user adds. Secrets are write-only: they appear in no response. */
export const ServerAuthSchema = Type.Object({
	kind: Lit(["none", "token", "header", "oauth"] as const),
	/** The bearer token, or the header's value. */
	token: Opt(Type.String({ maxLength: 4000 })),
	/** The header's name, for `header`. */
	header: Opt(Type.String({ maxLength: 100 })),
	/** For servers that do not register clients themselves. */
	clientId: Opt(Type.String({ maxLength: 500 })),
	clientSecret: Opt(Type.String({ maxLength: 2000 })),
});

export type ServerAuth = Static<typeof ServerAuthSchema>;

/** One account of a connected app: the main one, or another the owner added beside it ("Personal"). */
export const AppAccountSchema = Type.Object({
	id: Id,
	label: Type.String(),
	main: Type.Boolean(),
	status: Lit(["connected", "pending", "reconnect"] as const),
});

export type AppAccount = Static<typeof AppAccountSchema>;

/** One app in the catalog. Deliberately has no field for where the entry came from. */
export const CatalogEntrySchema = Type.Object({
	id: Id,
	name: Type.String(),
	maker: Type.String(),
	category: CatalogCategorySchema,
	icon: Type.String(),
	description: Type.String(),
	auth: Lit(["oauth", "api_key", "none"] as const),
	skills: Type.Array(Type.Object({ name: Type.String(), description: Type.String() })),
	/** At most 500 characters; the bot always follows it when using the app. */
	usageNote: Opt(Type.String({ maxLength: 500 })),
	permissions: ConnectorPermissionsSchema,
	/** One line naming a third party that processes this app's data, when one does. */
	notice: Opt(Type.String()),
	connection: Opt(Type.Object({ status: Lit(["connected", "reconnect", "off"] as const), connectedAt: Time })),
	/** A connected app's accounts, when it has more than its main one or the main one was named. */
	accounts: Opt(Type.Array(AppAccountSchema)),
	/** A server the user added themselves: it can be removed, and its address is shown to them. */
	custom: Opt(Type.Boolean()),
	url: Opt(Type.String()),
	/** The newest check of a server KnightCode reaches directly: whether it answered, and with how many tools. */
	health: Opt(ServerHealthSchema),
	/** The server's tools as last listed, so each can get its own permission. */
	tools: Opt(
		Type.Array(
			Type.Object({
				name: Type.String(),
				description: Type.String(),
				read: Type.Boolean(),
				/** It deletes or destroys something: it asks first even when the app's writes run on their own. */
				destructive: Opt(Type.Boolean()),
			}),
		),
	),
});

export type CatalogEntry = Static<typeof CatalogEntrySchema>;

export const SkillScopeSchema = Lit(["user", "bot", "app", "catalog"] as const);

export type SkillScope = Static<typeof SkillScopeSchema>;

/**
 * A file kept beside a skill's steps, as in an Agent Skills folder: `references/` the bot reads when it needs them,
 * `scripts/` it runs on its computer, `assets/` it copies or fills in. `path` is relative to the skill's folder.
 */
export const SkillFileSchema = Type.Object({ path: Type.String(), size: Type.Number() });

export type SkillFile = Static<typeof SkillFileSchema>;

/** A file as sent: text as is, anything else base64 (`encoding: "base64"`). */
export const SkillFileUploadSchema = Type.Object({
	path: Type.String(),
	content: Type.String(),
	encoding: Opt(Lit(["utf8", "base64"] as const)),
});

export type SkillFileUpload = Static<typeof SkillFileUploadSchema>;

/**
 * A browser task the bot saved as the steps that worked, which it replays in one call without working each step out
 * again. `steps` are lines for the owner ("click button \"Sign in\""); typed text may hold placeholders a replay fills.
 */
export const SavedStepsSchema = Type.Object({
	id: Id,
	label: Type.String(),
	description: Opt(Type.String()),
	/** The site its first address opens. */
	site: Opt(Type.String()),
	steps: Type.Array(Type.String()),
	/** What a replay must be given, by name. */
	placeholders: Type.Array(Type.String()),
	savedAt: Time,
	replays: Type.Number(),
	lastReplayAt: Opt(Time),
	/** How the last replay went: every step ran, or the step it stopped at (from 1) and why. */
	lastOutcome: Opt(
		Type.Union([
			Type.Object({ ok: Type.Literal(true) }),
			Type.Object({ ok: Type.Literal(false), step: Type.Number(), reason: Type.String() }),
		]),
	),
});

export type SavedSteps = Static<typeof SavedStepsSchema>;

/** An element on the bot's page the owner pointed at on its screen: its ref for the bot's steps, role, name, a CSS
 * selector and its words. */
export const PointedElementSchema = Type.Object({
	ref: Type.String(),
	role: Type.String(),
	name: Type.String(),
	selector: Opt(Type.String()),
	text: Opt(Type.String()),
});

export type PointedElement = Static<typeof PointedElementSchema>;

export const SkillSchema = Type.Object({
	id: Id,
	name: Type.String({ minLength: 1 }),
	/** When to use it, in one line. */
	description: Type.String(),
	content: Type.String(),
	scope: SkillScopeSchema,
	botId: Opt(Id),
	appId: Opt(Id),
	/** The skill's other files, sorted by path; absent when it is only its steps. */
	files: Opt(Type.Array(SkillFileSchema)),
	/** A bot's skill the owner edited: the bot no longer changes it without asking. */
	ownerEdited: Opt(Type.Boolean()),
	/** Only the owner starts it: bots use it only when the owner asks for it by name (disable-model-invocation). */
	ownerOnly: Opt(Type.Boolean()),
	updatedAt: Time,
	/** When a bot last read it (noted at most once a day); absent when no bot has yet. */
	usedAt: Opt(Time),
	/** How many times bots have read it; absent before the first. */
	uses: Opt(Type.Number()),
});

export type Skill = Static<typeof SkillSchema>;

/** An earlier version of a skill: the text a change replaced, newest first. */
export const SkillRevisionSchema = Type.Object({
	version: Type.Number(),
	name: Type.String(),
	description: Type.String(),
	content: Type.String(),
	/** When this text was written. */
	writtenAt: Time,
	/** When a change replaced it, and who made that change: "owner", or the bot's id. */
	replacedAt: Time,
	replacedBy: Opt(Type.String()),
});

export type SkillRevision = Static<typeof SkillRevisionSchema>;

export const SkillDraftSchema = Type.Object({
	name: Type.String(),
	description: Type.String(),
	content: Type.String(),
	/** Its SKILL.md says only a person starts it (disable-model-invocation). */
	ownerOnly: Opt(Type.Boolean()),
	/** The files that come with it, listed before they are fetched (a GitHub preview). */
	files: Opt(Type.Array(SkillFileSchema)),
});

export type SkillDraft = Static<typeof SkillDraftSchema>;

// ─── Pages ──────────────────────────────────────────────────────────────────

/** A declarative chart the client renders; never code. */
export const ChartSpecSchema = Type.Object({
	kind: Lit(["line", "bar", "area", "pie"] as const),
	title: Opt(Type.String()),
	labels: Type.Array(Type.String()),
	series: Type.Array(Type.Object({ name: Type.String(), values: Type.Array(Type.Number()) })),
});

export type ChartSpec = Static<typeof ChartSpecSchema>;

const Cell = Type.Union([Type.String(), Type.Number(), Type.Null()]);

/** What a page button, or a code page's `page.runRoutine` / `page.runAction`, does when pressed. */
export const PageActionSchema = Type.Union([
	Type.Object({ kind: Type.Literal("routine"), routineId: Id }),
	Type.Object({
		kind: Type.Literal("connector"),
		appId: Id,
		tool: Type.String(),
		args: Type.Record(Type.String(), Json),
	}),
]);

export type PageAction = Static<typeof PageActionSchema>;

export const PageBlockSchema = Type.Union([
	/**
	 * A whole page as the bot's own HTML (styles and scripts inline) with its data snapshot. The client runs it in a
	 * sandboxed frame with no network, so it can draw anything but reach nothing; actions go through the app.
	 */
	Type.Object({ type: Type.Literal("html"), id: Id, html: Type.String({ maxLength: 400_000 }), data: Opt(Json) }),
	/** Rich text as Markdown; rendered without raw HTML. */
	Type.Object({ type: Type.Literal("text"), id: Id, text: Type.String() }),
	Type.Object({
		type: Type.Literal("table"),
		id: Id,
		columns: Type.Array(Type.String()),
		rows: Type.Array(Type.Array(Cell)),
	}),
	Type.Object({ type: Type.Literal("chart"), id: Id, spec: ChartSpecSchema }),
	Type.Object({ type: Type.Literal("image"), id: Id, fileId: Id, alt: Type.String() }),
	Type.Object({ type: Type.Literal("file"), id: Id, fileId: Id, name: Type.String() }),
	Type.Object({
		type: Type.Literal("widget"),
		id: Id,
		title: Type.String(),
		source: Type.Object({ kind: Lit(["routine", "connector", "file"] as const), ref: Type.String() }),
		view: Lit(["number", "list", "table", "chart"] as const),
		data: Opt(Json),
		refreshedAt: Opt(Time),
	}),
	Type.Object({ type: Type.Literal("button"), id: Id, label: Type.String(), action: PageActionSchema }),
]);

export type PageBlock = Static<typeof PageBlockSchema>;

export const PageSummarySchema = Type.Object({
	id: Id,
	title: Type.String(),
	/** One emoji the bot picked for the page. */
	icon: Opt(Type.String()),
	ownerBotId: Id,
	pinned: Type.Boolean(),
	updatedAt: Time,
});

export type PageSummary = Static<typeof PageSummarySchema>;

export const PageSchema = Type.Object({
	...PageSummarySchema.properties,
	version: Type.Number(),
	blocks: Type.Array(PageBlockSchema),
});

export type Page = Static<typeof PageSchema>;

// ─── Inbox and tasks ────────────────────────────────────────────────────────

export const InboxKindSchema = Lit(["approval", "question", "takeover", "review", "failure", "task", "nudge"] as const);

export type InboxKind = Static<typeof InboxKindSchema>;

export const InboxItemSchema = Type.Object({
	id: Id,
	kind: InboxKindSchema,
	botId: Id,
	title: Type.String(),
	detail: Opt(Type.String()),
	/** The chat entry this item links to. */
	entryId: Opt(Id),
	approvalId: Opt(Id),
	createdAt: Time,
	pinned: Type.Boolean(),
	done: Type.Boolean(),
	read: Type.Boolean(),
});

export type InboxItem = Static<typeof InboxItemSchema>;

export const TaskSchema = Type.Object({
	id: Id,
	title: Type.String(),
	ownerBotId: Opt(Id),
	status: Lit(["open", "done"] as const),
	due: Opt(Time),
	source: Lit(["user", "bot", "open-work"] as const),
	createdAt: Time,
});

export type Task = Static<typeof TaskSchema>;

/** "While you were away": what finished, waits and failed across bots. */
export const CatchUpSchema = Type.Object({
	since: Time,
	summary: Type.String(),
	finished: Type.Array(InboxItemSchema),
	waiting: Type.Array(InboxItemSchema),
	failed: Type.Array(InboxItemSchema),
});

export type CatchUp = Static<typeof CatchUpSchema>;
