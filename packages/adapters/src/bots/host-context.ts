// What a bot host keeps while it runs: the configs it hands each bot's pieces, and its maps of held bots.
import { type BotActionsConfig, cardsChanged } from "./actions.ts";
import type { AlongsideConfig } from "./alongside.ts";
import { type BotComputer, botComputer } from "./bot-computer.ts";
import { accountConnectors } from "./connectors.ts";
import type { BotHostConfig } from "./host.ts";
import type { BotMemoryConfig } from "./memory.ts";
import { type BotMessagesConfig, chainHop } from "./messages.ts";
import type { BotNudgesConfig } from "./nudges.ts";
import { watchQuickUpdates } from "./quick-updates.ts";
import { type BotRoutinesConfig, chainedReport } from "./routines.ts";
import { AccountState } from "@bots/core/account";
import { SettingsStore, accountModels, meta } from "@bots/core/bots";
import { pendingReplies } from "@bots/core/channels";
import type { ConnectorsConfig } from "@bots/core/connectors";
import { modelHelper } from "@bots/core/memory";
import { addHostEntry } from "@bots/core/threads";
import { accountCredentials, vaultMaskValues } from "@bots/core/vault";
import { scopedDatabase } from "@bots/db";
import type { Database } from "@bots/ports";
import type { ConversationView } from "@bots/protocol";
import type { AssistantMessage } from "@knightcode/ai";
import { BACKGROUND_CONTEXT } from "@knightcode/chord/context";
import type { Extension, Registry } from "@knightcode/durable";
import pg from "pg";

/** The state and configs one bot host shares between building bots' extensions and holding them. */
export function hostContext(pool: pg.Pool, config: BotHostConfig) {
	const database = scopedDatabase(pool);
	const files = { database, storage: config.storage, kek: config.kek };
	const connectors: ConnectorsConfig | undefined = config.connectors && {
		...config.connectors,
		database,
		storage: config.storage,
	};
	const actions: BotActionsConfig = {
		pool,
		database,
		models: config.models,
		kek: config.kek,
		jobs: config.jobs,
		...(config.adapters ? { adapters: config.adapters } : {}),
		...(config.tellBot ? { tellBot: config.tellBot } : {}),
		...(connectors ? { connectors } : {}),
		...(config.channels ? { channels: config.channels } : {}),
		harnessOf: (botId) => config.runner().held(botId)?.harness,
		...(config.githubApp ? { githubApp: config.githubApp } : {}),
		...(config.push ? { push: config.push } : {}),
		...(config.payments ? { payments: config.payments } : {}),
		...(config.devVaultOrigins ? { devVaultOrigins: config.devVaultOrigins } : {}),
		...(config.coding ? { coding: config.coding } : {}),
		...(config.meetings ? { meetings: config.meetings } : {}),
	};
	const routines: BotRoutinesConfig = {
		pool,
		database,
		runner: config.runner,
		jobs: config.jobs,
		...(config.push ? { push: config.push } : {}),
		...(connectors
			? {
					appEventsChanged: (accountId: string) =>
						accountConnectors(connectors, config.kek, accountId)
							.syncAppTriggers()
							.then(() => undefined),
				}
			: {}),
	};
	// A routine beside the chat: its report sets off the routines chained to it, as one in the chat does.
	const alongsideFor = (accountId: string): AlongsideConfig => ({
		pool,
		database,
		runner: config.runner,
		reported: (sql, store, routineId, report) => chainedReport(routines, sql, accountId, store, routineId, report),
	});
	const memoryConfig: BotMemoryConfig = { database, models: config.models, kek: config.kek };
	const nudges: BotNudgesConfig = {
		pool,
		database,
		models: config.models,
		kek: config.kek,
		jobs: config.jobs,
		runner: config.runner,
		...(connectors ? { connectors } : {}),
		...(config.push ? { push: config.push } : {}),
		...(config.observations ? { observations: config.observations } : {}),
	};
	// Each bot's observer extension, as last built: the observer conversation resolves it by name.
	const observers = new Map<string, Extension>();
	const messages: BotMessagesConfig = {
		pool,
		database,
		runner: config.runner,
		files: { database, storage: config.storage, kek: config.kek },
		...(config.computers ? { computers: config.computers } : {}),
	};
	const fallBackConfig = {
		pool,
		database,
		models: config.models,
		kek: config.kek,
		...(config.desktop ? { relay: config.desktop } : {}),
	};
	const hosted = new Map<string, Hosted>();
	const delivering = new Map<string, Promise<void>>();
	// The extensions and registry a bot's harness opened with, until onOpen takes them into the bot's entry.
	const opening = new Map<string, { extensions: Extension[]; registry: Registry }>();
	const settingsOf = (botId: string, accountId: string) =>
		database.account(accountId, (sql) => new SettingsStore(sql, accountId, botId).read());
	/**
	 * The bot's extensions with its apps as they are now. An app that cannot be listed now (a server down, the provider
	 * not answering) leaves the bot its other tools.
	 */
	// Each held bot's subscription to its account's local model changes.
	const modelRefresh = new Map<string, () => void>();
	// Each bot's choosable tools as last built, for its settings screen.
	const choices = new Map<string, { name: string; description: string }[]>();
	// When each bot last sent a progress line to its waiting chats.
	const progressAt = new Map<string, number>();
	/**
	 * The chat apps' requests the bot's chat run is answering right now (their submissions are in its active run). A run
	 * in another conversation (a routine's, a helper's) answers none of them.
	 */
	const answeringRequests = async (
		accountId: string,
		botId: string,
		from?: { conversationId: string },
	): Promise<string[]> => {
		const harness = config.runner().held(botId)?.harness;
		if (!harness || !from) return [];
		if (String((await harness.root(context)).id) !== from.conversationId) return [];
		const pending = await database.account(accountId, (sql) => pendingReplies(sql, botId));
		const answers: string[] = [];
		for (const row of pending) {
			const submission = await harness.submission(row.submissionId as never, context);
			if (submission && (await submission.status(context)).status === "placed") answers.push(row.requestId);
		}
		return answers;
	};
	/** Starts a run's quick updates when the owner wants them and the run answers the owner's own new message. */
	const startQuickUpdates = async (entry: Hosted, accountId: string, botId: string) => {
		const view = entry.view!;
		const newest = [...view().entries].reverse().find((item) => item.kind === "message" && item.role === "user");
		// Only a message the owner just sent: a run that started some other way gets no ack.
		if (!newest || Date.now() - newest.createdAt > 60_000) return;
		// One set of updates per message, claimed before anything is awaited: two wakes close together, or a run sent
		// on for the same message, would each start their own and the chat would hear two acks.
		if (entry.updatesFor === newest.id) return;
		entry.updatesFor = newest.id;
		const run = entry.runsEnded ?? 0;
		const setup = await database.account(accountId, async (sql) => {
			const profile = await new AccountState(sql, accountId).profile();
			if (profile.quickUpdates === false) return undefined;
			if (await meta(sql, botId, "routine_input")) return undefined;
			const settings = await new SettingsStore(sql, accountId, botId).read();
			const model = profile.helperModels.updates ?? settings.model;
			return model ? { model, name: settings.name, purpose: settings.purpose } : undefined;
		});
		if (!setup || (await chainHop(database, accountId, botId)) > 0) return;
		// The run ended (or the bot closed) while those were read: its updates would talk over the next one.
		if ((entry.runsEnded ?? 0) !== run || entry.stopUpdates) return;
		const helper = modelHelper(
			accountModels(config.models, accountCredentials(database, config.kek, accountId)),
			setup.model,
		);
		entry.stopUpdates = watchQuickUpdates({
			name: setup.name,
			...(setup.purpose ? { purpose: setup.purpose } : {}),
			view,
			write: (prompt) => helper(prompt, "Write the message."),
			post: async (id, text) => {
				await database.account(accountId, (sql) =>
					addHostEntry(sql, accountId, botId, { kind: "message", id, role: "assistant", text, createdAt: Date.now() }),
				);
				await cardsChanged(pool, botId);
			},
			recentAcks: entry.recentAcks,
		});
	};
	/** The model each bot was last said to be slow to start answering, so the chat says it once in a row. */
	const slowSaid = new Map<string, string>();
	// When each bot last stored that its model answered.
	const aliveAt = new Map<string, number>();
	// Each bot's computer, while this process holds the bot.
	const computers = new Map<string, BotComputer>();
	const computerOf = async (botId: string, accountId: string) => {
		if (!config.computers) return undefined;
		const existing = computers.get(botId);
		if (existing) return existing;
		const made = await botComputer(config.computers, actions, { storage: config.storage }, accountId, botId);
		computers.set(botId, made);
		return made;
	};

	return {
		pool,
		config,
		database,
		files,
		connectors,
		actions,
		routines,
		alongsideFor,
		memoryConfig,
		nudges,
		observers,
		messages,
		fallBackConfig,
		hosted,
		delivering,
		opening,
		settingsOf,
		modelRefresh,
		choices,
		progressAt,
		answeringRequests,
		startQuickUpdates,
		slowSaid,
		aliveAt,
		computers,
		computerOf,
	};
}

export type HostContext = ReturnType<typeof hostContext>;

export const context = BACKGROUND_CONTEXT;

/** At most one progress line every 20 seconds, so long work says where it is without flooding the chat. */
export const PROGRESS_GAP_MS = 20_000;

export interface Hosted {
	stopWatch(): Promise<unknown>;
	stopCards(): void;
	stopTools(): void;
	/** Frame writes, one at a time in version order. */
	writing: Promise<void>;
	/** The text of the newest answer this run, for the sidebar when the run ends. */
	lastReply?: string;
	/** This run is a routine run that said it found nothing new: its answer is not previewed or pushed. */
	quiet?: boolean;
	/** This run's provider responses, whose usage is recorded when its work ends. */
	responses: AssistantMessage[];
	/** The chat as sockets see it, for the quick updates. */
	view?: () => ConversationView;
	/** Stops this run's quick updates. */
	stopUpdates?: () => void;
	/** How many runs have ended (or the bot closed), so updates started for one run never outlive it. */
	runsEnded?: number;
	/** The owner's message the quick updates were started for, so it gets them once. */
	updatesFor?: string;
	/** The stock acks this chat heard lately. */
	recentAcks: string[];
}

/** The accounts' saved secret values for masking, read at most every 30 seconds, and the last ones read. */
export const maskCache = new Map<string, { at: number; values: Promise<readonly string[]>; last: readonly string[] }>();

export function maskValues(database: Database, kek: CryptoKey, accountId: string): () => Promise<readonly string[]> {
	return () => {
		const held = maskCache.get(accountId);
		if (held && Date.now() - held.at <= 30_000) return held.values;
		const values = database.account(accountId, (sql) => vaultMaskValues(sql, kek, accountId));
		const entry = { at: Date.now(), values, last: held?.last ?? [] };
		maskCache.set(accountId, entry);
		values.then(
			(read) => (entry.last = read),
			() => maskCache.delete(accountId),
		);
		return values;
	};
}

/** The values last read for masking, for code that cannot wait (the streamed answer's projection). */
export function lastMaskValues(accountId: string): readonly string[] {
	return maskCache.get(accountId)?.last ?? [];
}
