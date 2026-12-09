import type { AssistantMessage } from "@knightcode/ai";
import { BACKGROUND_CONTEXT } from "@knightcode/chord/context";
import { type ConversationView, encodeFrame, previewLine, type ServerFrame } from "@bots/protocol";
import { modelHelper } from "@bots/core/memory";
import {
	type BotAgent,
	botExtensions,
	botModel,
	choosableTools,
	meta,
	type ModelsConfig,
	accountModels,
	noteActivity,
	noteBotSaid,
	noteCurrentTime,
	quickToAnswer,
	talkingStyleOf,
	setBotStatus,
	setMeta,
	SettingsStore,
	updateBotTool,
} from "@bots/core/bots";
import { AccountState } from "@bots/core/account";
import { pendingReplies, progressLine } from "@bots/core/channels";
import type { WebAccess } from "@bots/core/web";
import { markOutside } from "@bots/core/approvals";
import { actionsTool, recentActions } from "@bots/core/actions";
import { publicOnlyFetch } from "../network/public-fetch.ts";
import { updateOwnSettings } from "./self-settings.ts";
import { backupModels, fallBack, returnToOwnModel } from "./backup-models.ts";
import { watchQuickUpdates } from "./quick-updates.ts";
import { accountModelsWithLocal } from "../desktop/local-models.ts";
import { desktopExec } from "../desktop/desktop.ts";
import type { DesktopRelay } from "../desktop/relay.ts";
import { myComputerTool } from "./my-computer.ts";
import { myScreenTools } from "./my-screen.ts";
import { readAccount } from "@bots/core/account";
import {
	availableImageModels,
	botKnowledge,
	botOutput,
	getFile,
	imageTool,
	readFileTool,
	voiceNoteTool,
} from "@bots/core/files";
import { type BotsVoice, NoVoiceKey } from "../voice/index.ts";
import { accountCredentials, scrub, vaultDelete, vaultMaskValues } from "@bots/core/vault";
import {
	approvalSettings,
	computerChecker,
	gate,
	isOutside,
	noteChecker,
	rulesTool,
	siteChecker,
} from "@bots/core/approvals";
import { fleetTools, messageBotTool, startHelperTool, teamText } from "@bots/core/groups";
import { billingState, planCovered, recordUsage, usageByModel } from "@bots/core/billing";
import {
	bankAccounts,
	bankAccountsTool,
	buyTool,
	checkLimits,
	fillCardTool,
	financeAvailable,
	paymentsAvailable,
} from "@bots/core/payments";
import { addCard, addHostEntry, patchCard } from "@bots/core/threads";
import { pageTools, refreshRoutineWidgets } from "@bots/core/pages";
import { myRoutinesTool } from "@bots/core/routines";
import { boardTool, dispatchReady, ticketPrompt } from "@bots/core/board";
import { ALONGSIDE, type AlongsideConfig, resumeAlongside, startAlongside } from "./alongside.ts";
import { meetingsTool } from "@bots/core/meetings";
import { type BotMeetingsConfig, transcribeFile } from "../meetings/index.ts";
import { wakeRun } from "../runs/wake.ts";
import { inboxTools } from "@bots/core/mail";
import { followComputerUse, returnFromComputer } from "./computer-model.ts";
import { prepareSkill, skillTools, stepLines } from "@bots/core/skills";
import { forgetPageOf, readSavedSteps, savedStepsText } from "@bots/core/computers";
import { isKept, isQuiet, LiveView, type ViewExtras } from "@bots/core/threads";
import { appendAccountEvent, appendFrame, type Fanout, latestFrameVersion, scopedDatabase, topics } from "@bots/db";
import type { ConnectorsConfig } from "@bots/core/connectors";
import { createRegistry, type Extension, type Registry, type ToolRegistration, type Wake } from "@knightcode/durable";
import type { Database, ObjectStorage } from "@bots/ports";
import type pg from "pg";
import type { BotHarnessOptions, BotRunner, RunningBot } from "../runs/runner.ts";
import type { InputHooks } from "../runs/wake.ts";
import {
	type BotActionsConfig,
	cardsChanged,
	gateContext,
	OTHERS_KEY,
	postFiles,
	RUN_KEY,
	viewExtras,
} from "./actions.ts";
import { needsYouChanged, notifyOwner, type PushKeys } from "./inbox.ts";
import {
	botRequestAdmitted,
	type BotMessagesConfig,
	chainHop,
	otherBots,
	returnResults,
	sendBotMessage,
} from "./messages.ts";
import { type BotChannelsConfig, channelInputAdmitted, deliverReplies, sendProgress } from "./channels.ts";
import { ownerCards } from "./owner-cards.ts";
import { botVaultTools } from "./vault.ts";
import { botCodingTool, type CodingStartConfig } from "./coding.ts";
import { type BotMemoryConfig, helperOf, learnFromRun, memoryAgent, recallBeforeInput } from "./memory.ts";
import { checkFinished } from "./finish-check.ts";
import { reviewSkills } from "./skill-review.ts";
import { accountConnectors, botApps, checkBotTool } from "./connectors.ts";
import { fleetDeps, offerFleet } from "./fleet.ts";
import { type BotPaymentsConfig, purchaseCredential } from "./payments.ts";
import { type BotComputer, botComputer, checkedComputerTool, computerAllowed } from "./bot-computer.ts";
import type { BotComputersConfig } from "./computers.ts";
import {
	type BotRoutinesConfig,
	chainedReport,
	rearmBot,
	routinesChanged,
	routineInputAdmitted,
	routineOutcome,
	runGrant,
	storeWake,
} from "./routines.ts";
import {
	type BotNudgesConfig,
	botPreparedTools,
	observerExtension,
	resumeObserverCheck,
	startObserverCheck,
} from "./nudges.ts";

const context = BACKGROUND_CONTEXT;
const PROGRESS_GAP_MS = 20_000;

export interface BotHost {
	inputHooks: InputHooks;
	harnessOptions(botId: string, accountId: string): Promise<BotHarnessOptions>;
	onOpen(bot: RunningBot): Promise<void>;
	onWake(bot: RunningBot, wake: Wake): Promise<void>;
	onClose(bot: RunningBot): Promise<void>;
	toolChoices(botId: string, accountId: string): Promise<{ name: string; description: string; enabled: boolean }[]>;
}

interface Hosted {
	stopWatch(): Promise<unknown>;
	stopCards(): void;
	stopTools(): void;
	writing: Promise<void>;
	lastReply?: string;
	quiet?: boolean;
	responses: AssistantMessage[];
	view?: () => ConversationView;
	stopUpdates?: () => void;
	runsEnded?: number;
	updatesFor?: string;
	recentAcks: string[];
}

export interface BotHostConfig {
	observations?: BotNudgesConfig["observations"];
	models: ModelsConfig;
	storage: ObjectStorage;
	kek: CryptoKey;
	fanout: Pick<Fanout, "subscribe">;
	adapters?: BotActionsConfig["adapters"];
	jobs: BotActionsConfig["jobs"];
	tellBot?: BotActionsConfig["tellBot"];
	connectors?: Omit<ConnectorsConfig, "database" | "storage">;
	channels?: BotChannelsConfig;
	runner(): BotRunner;
	githubApp?: BotActionsConfig["githubApp"];
	push?: PushKeys;
	payments?: BotPaymentsConfig;
	desktop?: DesktopRelay;
	computers?: BotComputersConfig;
	devVaultOrigins?: readonly string[];
	coding?: CodingStartConfig;
	searchKey?: string;
	web?: Pick<WebAccess, "transport" | "resolve" | "fetch">;
	meetings?: BotMeetingsConfig;
	voice?: BotsVoice;
}

export function createBotHost(pool: pg.Pool, config: BotHostConfig): BotHost {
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
	const opening = new Map<string, { extensions: Extension[]; registry: Registry }>();
	const settingsOf = (botId: string, accountId: string) =>
		database.account(accountId, (sql) => new SettingsStore(sql, accountId, botId).read());
	const modelRefresh = new Map<string, () => void>();
	const choices = new Map<string, { name: string; description: string }[]>();
	const progressAt = new Map<string, number>();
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
	const startQuickUpdates = async (entry: Hosted, accountId: string, botId: string) => {
		const view = entry.view!;
		const newest = [...view().entries].reverse().find((item) => item.kind === "message" && item.role === "user");
		if (!newest || Date.now() - newest.createdAt > 60_000) return;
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
	const slowSaid = new Map<string, string>();
	const aliveAt = new Map<string, number>();
	const computers = new Map<string, BotComputer>();
	const computerOf = async (botId: string, accountId: string) => {
		if (!config.computers) return undefined;
		const existing = computers.get(botId);
		if (existing) return existing;
		const made = await botComputer(config.computers, actions, { storage: config.storage }, accountId, botId);
		computers.set(botId, made);
		return made;
	};
	const extensionsOf = async (botId: string, accountId: string) => {
		const apps = connectors
			? await botApps(connectors, actions, accountId, botId).catch((error: unknown) => {
					console.error(`bot ${botId}: its apps were not loaded`, error);
					return undefined;
				})
			: undefined;
		const outside = () => database.account(accountId, (sql) => isOutside(sql, botId, RUN_KEY));
		const memory = memoryAgent(
			memoryConfig,
			accountId,
			botId,
			() => config.runner().held(botId)!.harness.root(context),
			outside,
			noteChecker(gateContext(actions, accountId, botId)),
		);
		const settings = await settingsOf(botId, accountId);
		const skills = skillTools({
			database,
			accountId,
			botId,
			outside,
			prepare: async (draft) => {
				const helper = await helperOf(memoryConfig, accountId, botId);
				return helper ? prepareSkill(helper, draft) : draft;
			},
			...(settings.computerAccess && config.computers
				? { computer: { allowed: computerAllowed(actions, accountId, botId) } }
				: {}),
			apps: async () => {
				if (!connectors) return [];
				const appIds = (await settingsOf(botId, accountId)).appIds ?? [];
				const entries = await accountConnectors(connectors, config.kek, accountId).catalog({ ids: appIds });
				return entries.map((entry) => ({ name: entry.name, connected: entry.connection?.status === "connected" }));
			},
			presets: async () => (connectors ? accountConnectors(connectors, config.kek, accountId).helperPresets() : []),
			changed: () => cardsChanged(pool, botId),
		});
		const cloudModels = accountModels(config.models, accountCredentials(database, config.kek, accountId));
		const images = await availableImageModels(cloudModels);
		const country = await database.account(accountId, async (sql) => (await billingState(sql, accountId)).country);
		const payments = config.payments;
		const bank = payments?.bank;
		const money: ToolRegistration[] = [];
		if (payments && paymentsAvailable(payments.stripe.paymentsCountries, country)) {
			money.push(
				buyTool({
					spendCheck: (amount) => database.account(accountId, (sql) => checkLimits(sql, botId, amount)),
					gate: (intent, options) => gate(gateContext(actions, accountId, botId), intent, options),
				}),
			);
			if (settings.computerAccess && config.computers)
				money.push(
					fillCardTool({
						credential: (approvalId) => purchaseCredential(payments, database, accountId, botId, approvalId),
						fill: async (ref, value, label) => {
							const computer = await computerOf(botId, accountId);
							if (!computer) return { error: "This bot has no computer." };
							return computer.fillCard(ref, value, label);
						},
					}),
				);
		}
		if (bank && financeAvailable(country))
			money.push(bankAccountsTool(() => bankAccounts({ database, kek: config.kek, bank }, accountId)));
		let ownTools: readonly ToolRegistration[] = [];
		const helper = {
			...startHelperTool({
				tools: () => ownTools,
				inherit: async () => {},
				presets: async () => (connectors ? accountConnectors(connectors, config.kek, accountId).helperPresets() : []),
				card: async (helperId, card) => {
					const id = `helper-${helperId}`;
					await database.account(accountId, async (sql) => {
						if (!(await patchCard(sql, botId, id, () => ({ type: "helper", ...card }))))
							await addCard(sql, accountId, botId, { type: "helper", ...card }, Date.now(), id);
					});
					await cardsChanged(pool, botId);
				},
			}),
			deferred: true as const,
		} as ToolRegistration;
		const agent: BotAgent = {
			...(apps ? { apps } : {}),
			settings: () => settingsOf(botId, accountId),
			computer: settings.computerAccess && config.computers !== undefined,
			talk: async () => {
				const profile = await database.account(accountId, (sql) => new AccountState(sql, accountId).profile());
				return { style: talkingStyleOf(profile.talkingStyle), quickUpdates: profile.quickUpdates !== false };
			},
			web: {
				transport: publicOnlyFetch(),
				...(config.searchKey ? { searchKey: config.searchKey } : {}),
				...config.web,
				entered: () => database.account(accountId, (sql) => markOutside(sql, accountId, botId, RUN_KEY, "web")),
				checkSite: siteChecker(gateContext(actions, accountId, botId)),
				seesImages: async () => {
					const model = await database.account(accountId, (sql) => botModel(sql, botId));
					const models = accountModels(config.models, accountCredentials(database, config.kek, accountId));
					return model !== undefined && (models.getModel(model.provider, model.modelId)?.input ?? []).includes("image");
				},
			},
			disabled: settings.disabledTools ?? [],
			secrets: maskValues(database, config.kek, accountId),
			onCompacted: () => forgetPageOf(botId),
			knowledge: botKnowledge(files, accountId, botId),
			gate: (intent, options) => gate(gateContext(actions, accountId, botId), intent, options),
			memory: memory.memory,
			skills: skills.section,
			...(settings.computerAccess && config.computers
				? {
						savedSteps: async () =>
							savedStepsText(await database.account(accountId, (sql) => readSavedSteps(sql, botId))),
					}
				: {}),
			team: async () => teamText(await otherBots(database, accountId, botId)),
			tools: [
				actionsTool((since) => database.account(accountId, (sql) => recentActions(sql, botId, since))),
				readFileTool(async (id) => {
					const found = await getFile(files, accountId, id).catch(() => undefined);
					if (!found || !(found.ref.botId === botId || (found.ref.kind === "attachment" && !found.ref.botId)))
						return undefined;
					return { name: found.ref.name, mime: found.ref.mime, bytes: found.body };
				}),
				rulesTool({
					gate: (intent, options) => gate(gateContext(actions, accountId, botId), intent, options),
					read: () => database.account(accountId, async (sql) => (await approvalSettings(sql, accountId)).rules ?? ""),
					...(connectors
						? { check: (tool, target) => checkBotTool(connectors, actions, accountId, botId, tool, target) }
						: {}),
				}),
				updateBotTool((input) =>
					updateOwnSettings(
						{
							pool,
							database,
							models: config.models,
							kek: config.kek,
							...(config.desktop ? { relay: config.desktop } : {}),
						},
						accountId,
						botId,
						input,
					),
				) as ToolRegistration,
				...(config.desktop
					? [
							checkedComputerTool(
								myComputerTool((session, command) =>
									desktopExec(config.desktop!, accountId, { botId, session, command }),
								),
								computerChecker(gateContext(actions, accountId, botId)),
							),
							...myScreenTools(
								(session, command) => desktopExec(config.desktop!, accountId, { botId, session, command }),
								() => database.account(accountId, async (sql) => (await readAccount(sql, accountId)).keptOutApps ?? []),
							).map((tool) =>
								tool.name === "my_screen_act"
									? checkedComputerTool(tool, computerChecker(gateContext(actions, accountId, botId)))
									: tool,
							),
						]
					: []),
				...memory.tools,
				...(config.channels?.mailDomain
					? (inboxTools({ database, accountId, botId, mailDomain: config.channels.mailDomain }) as ToolRegistration[])
					: []),
				...skills.tools,
				messageBotTool({
					directory: { bots: () => otherBots(database, accountId, botId) },
					hop: () => chainHop(database, accountId, botId),
					send: (message) =>
						sendBotMessage(
							messages,
							accountId,
							botId,
							message,
							settings.computerAccess
								? async (path) =>
										(await computerOf(botId, accountId))?.readFile(path) ?? { error: "This bot has no computer." }
								: undefined,
						),
				}) as ToolRegistration,
				...botPreparedTools(nudges, accountId, botId, async () => {
					if (await outside()) return false;
					if ((await chainHop(database, accountId, botId)) > 0) return false;
					const harness = config.runner().held(botId)?.harness;
					return !harness || !(await runGrant(database, harness, accountId, botId));
				}),
				...pageTools({
					database,
					accountId,
					botId,
					image: async (fileId) => {
						const file = await getFile(files, accountId, fileId);
						return file && { mime: file.ref.mime, bytes: file.body };
					},
					saved: async (page) => {
						await cardsChanged(pool, botId);
						await appendAccountEvent(pool, accountId, { kind: "page", pageId: page.id, version: page.version });
					},
				}),
				meetingsTool({
					database,
					accountId,
					botId,
					gate: (intent, options) => gate(gateContext(actions, accountId, botId), intent, options),
					...(config.meetings?.provider ? { provider: config.meetings.provider } : {}),
					transcribe: (fileId) =>
						transcribeFile(
							{
								files,
								credentials: (id) => accountCredentials(database, config.kek, id),
								...(config.meetings?.transcribeUrl ? { apiUrl: config.meetings.transcribeUrl } : {}),
							},
							accountId,
							fileId,
						),
					readOutside: () =>
						database.account(accountId, (sql) => markOutside(sql, accountId, botId, RUN_KEY, "channel")),
				}),
				boardTool({
					database,
					accountId,
					botId,
					bots: () =>
						database.account(
							accountId,
							async (sql) => (await sql.query<{ id: string; name: string }>("SELECT id, name FROM bots")).rows,
						),
					changed: () => appendAccountEvent(pool, accountId, { kind: "board" }).catch(() => undefined),
					assigned: async (ticket, to) => {
						const name = await database.account(
							accountId,
							async (sql) => (await new SettingsStore(sql, accountId, botId).read()).name,
						);
						await wakeRun(pool, config.runner(), accountId, to, {
							requestId: `ticket:${ticket.id}:${ticket.updatedAt}`,
							content: ticketPrompt(ticket, name),
							whenBusy: "followUp",
						});
					},
				}),
				myRoutinesTool({
					database,
					accountId,
					botId,
					outside: () => database.account(accountId, (sql) => isOutside(sql, botId, OTHERS_KEY)),
					changed: async (appEvents) => {
						await rearmBot(routines, accountId, botId);
						await cardsChanged(pool, botId);
						await routinesChanged(pool, accountId, botId);
						if (appEvents) await routines.appEventsChanged?.(accountId);
					},
					routineRun: async (conversationId) => {
						const held = config.runner().held(botId);
						const chat = held ? String((await held.harness.root(context)).id) : undefined;
						return database.account(accountId, async (sql) => {
							const beside = JSON.parse((await meta(sql, botId, ALONGSIDE)) || "null") as {
								requestId: string;
								conversationId?: string;
							} | null;
							if (beside?.conversationId === conversationId)
								return { requestId: beside.requestId, test: false, lane: "alongside" as const };
							if (chat !== undefined && conversationId !== chat) return undefined;
							const pending = JSON.parse((await meta(sql, botId, "routine_input")) || "null") as {
								requestId: string;
								submission?: string;
								run?: { test?: boolean };
							} | null;
							return pending?.submission
								? { requestId: pending.requestId, test: pending.run?.test === true, lane: "chat" as const }
								: undefined;
						});
					},
					quieted: () => {
						const entry = hosted.get(botId);
						if (!entry) return;
						entry.quiet = true;
						entry.lastReply = undefined;
					},
				}),
				helper,
				...ownerCards(actions, settings.computerAccess ? config.computers : undefined, accountId, botId),
				...botVaultTools(actions, accountId, botId),
				...(fleetTools(fleetDeps(actions, accountId, botId)) as ToolRegistration[]),
				...money,
				...(config.voice
					? [
							voiceNoteTool({
								speak: async (text) => {
									try {
										return (
											(await config.voice!.speak(accountId, text))?.bytes ?? {
												error: "There was nothing in it to say.",
											}
										);
									} catch (error) {
										return {
											error:
												error instanceof NoVoiceKey
													? "voice notes use the owner's own OpenAI key, and none is added (Settings, AI providers)."
													: "the speech service did not answer.",
										};
									}
								},
								save: botOutput(files, accountId, botId),
								post: postFiles(actions, accountId, botId, (from) => answeringRequests(accountId, botId, from)),
							}),
						]
					: []),
				...(images.length > 0
					? [
							imageTool({
								models: cloudModels,
								available: images,
								save: botOutput(files, accountId, botId),
								post: postFiles(actions, accountId, botId),
							}),
						]
					: []),
				...(settings.computerAccess ? ((await computerOf(botId, accountId))?.tools() ?? []) : []),
				...(settings.computerAccess && config.coding
					? [
							botCodingTool(
								config.coding,
								(intent, options) => gate(gateContext(actions, accountId, botId), intent, options),
								accountId,
								botId,
							),
						]
					: []),
			],
			onReply: (text) => {
				const entry = hosted.get(botId);
				if (entry && !isQuiet(text) && !isKept(text) && !entry.quiet) entry.lastReply = text;
			},
			onToolCalls: (names) => {
				const bot = config.runner().held(botId);
				if (bot)
					void followComputerUse(database, bot, names).catch((error: unknown) =>
						console.error(`bot ${botId}: computer model`, error),
					);
			},
			onResponse: (message) => {
				hosted.get(botId)?.responses.push(message);
				if (Date.now() - (aliveAt.get(botId) ?? 0) >= 60_000) {
					aliveAt.set(botId, Date.now());
					void database
						.account(accountId, (sql) => setMeta(sql, accountId, botId, "progress_at", String(Date.now())))
						.catch((error: unknown) => console.error(`bot ${botId}: stuck guard`, error));
				}
				const line = progressLine(message);
				const channels = config.channels;
				if (!line || !channels || Date.now() - (progressAt.get(botId) ?? 0) < PROGRESS_GAP_MS) return;
				progressAt.set(botId, Date.now());
				void sendProgress(database, channels, accountId, botId, line).catch((error: unknown) =>
					console.error(`bot ${botId}: progress`, error),
				);
			},
		};
		choices.set(
			botId,
			choosableTools(agent).map((tool) => ({ name: tool.name, description: tool.description })),
		);
		const { core, toolSearch } = botExtensions(agent);
		ownTools = core.tools ?? [];
		observers.set(
			botId,
			observerExtension(nudges, accountId, botId, {
				identity: async () => {
					const current = await settingsOf(botId, accountId);
					return [
						`You are ${current.name}${current.purpose ? `, ${current.purpose}` : ""}.`,
						...(current.instructions ? ["", current.instructions] : []),
					].join("\n");
				},
				shared: memory.memory.shared,
				own: memory.memory.own,
				onResponse: (message) => hosted.get(botId)?.responses.push(message),
			}),
		);
		return [core, toolSearch];
	};

	return {
		async toolChoices(botId: string, accountId: string) {
			await extensionsOf(botId, accountId);
			const off = new Set((await settingsOf(botId, accountId)).disabledTools ?? []);
			return (choices.get(botId) ?? []).map((tool) => ({ ...tool, enabled: !off.has(tool.name) }));
		},
		inputHooks: {
			beforeSubmit: async (bot, input) => {
				await noteCurrentTime(database, bot, input.requestId, async (note) => {
					const root = await bot.harness.root(context);
					await root.submit(
						{
							type: "write",
							requestId: note.requestId,
							entry: { kind: note.kind, model: [{ role: "user", content: note.text, timestamp: Date.now() }] },
						},
						context,
					);
				});
				if (!bot.harness.wake().active) {
					computers.get(bot.botId)?.newRun();
					await returnFromComputer(database, bot);
					await returnToOwnModel(fallBackConfig, bot);
				}
				await offerFleet(actions, bot, input);
				await recallBeforeInput(memoryConfig, bot, input);
			},
			observe: async (bot, input) => {
				if (!observers.has(bot.botId)) await extensionsOf(bot.botId, bot.accountId);
				await startObserverCheck(nudges, bot, input, observers.get(bot.botId)!);
			},
			alongside: async (bot, input) => {
				const extensions = opening.get(bot.botId)?.extensions ?? (await extensionsOf(bot.botId, bot.accountId));
				await startAlongside(alongsideFor(bot.accountId), bot, input, extensions);
			},
			onAdmitted: async (bot, input, id) => {
				await channelInputAdmitted(database, bot, input, id);
				await routineInputAdmitted(database, bot, input, id);
				await botRequestAdmitted(database, bot, input, id);
			},
		},
		async harnessOptions(botId, accountId) {
			const registry = createRegistry();
			const extensions = await extensionsOf(botId, accountId);
			for (const extension of extensions) registry.install(extension);
			registry.install(observers.get(botId)!);
			opening.set(botId, { extensions, registry });
			const localConfig = {
				pool,
				database,
				kek: config.kek,
				models: config.models,
				...(config.desktop ? { relay: config.desktop } : {}),
			};
			const models = await accountModelsWithLocal(localConfig, accountId);
			modelRefresh.get(botId)?.();
			modelRefresh.set(
				botId,
				config.fanout.subscribe(topics.accountModels(accountId), () => {
					void accountModelsWithLocal(localConfig, accountId)
						.then((fresh) => {
							for (const provider of models.getProviders())
								if (provider.id.startsWith("local-")) models.deleteProvider(provider.id);
							for (const provider of fresh.getProviders())
								if (provider.id.startsWith("local-")) models.setProvider(provider);
						})
						.catch((error: unknown) => console.error(`bot ${botId}: local models`, error));
				}),
			);
			return {
				models: quickToAnswer(models, {
					onSilent: async (model, waitedMs) => {
						const next = await database.account(accountId, async (sql) => {
							const tried = JSON.parse((await meta(sql, botId, "backup_tried")) || "[]") as string[];
							return (await backupModels(sql, accountId)).find(
								(backup) =>
									`${backup.provider}/${backup.modelId}` !== `${model.provider}/${model.id}` &&
									!tried.includes(`${backup.provider}/${backup.modelId}`),
							);
						});
						if (next) return "switch";
						if (slowSaid.get(botId) === model.id) return "wait";
						slowSaid.set(botId, model.id);
						await database.account(accountId, (sql) =>
							addHostEntry(sql, accountId, botId, {
								kind: "event",
								id: `event-${crypto.randomUUID()}`,
								text: `${model.name} has sent nothing for ${Math.round(waitedMs / 1000)} seconds; still waiting. A backup model (Settings, Models) would take over next time.`,
								createdAt: Date.now(),
							}),
						);
						await cardsChanged(pool, botId);
						return "wait";
					},
				}),
				registry,
				env: async () =>
					(await settingsOf(botId, accountId)).computerAccess ? (await computerOf(botId, accountId))?.env : undefined,
			};
		},

		async onOpen(bot) {
			const { botId, accountId, harness } = bot;
			const { extensions, registry } = opening.get(botId)!;
			opening.delete(botId);
			void resumeObserverCheck(nudges, bot).catch((error: unknown) =>
				console.error(`bot ${botId}: preparation check`, error),
			);
			void resumeAlongside(alongsideFor(bot.accountId), bot).catch((error: unknown) =>
				console.error(`bot ${botId}: routine beside the chat`, error),
			);
			const model = await database.account(accountId, (sql) => botModel(sql, botId));
			const settings = await settingsOf(botId, accountId);
			const root = await harness.root(context, {
				agent: {
					...(model ? { model } : {}),
					...(settings.thinking ? { thinkingLevel: settings.thinking as never } : {}),
					extensions,
				},
			});
			const selected = new Set((await root.agent(context)).extensions.map((extension) => extension.name));
			const missing = extensions.filter((extension) => !selected.has(extension.name));
			if (missing.length > 0) await root.configure({ extensions: { add: missing } }, context);
			let extras: ViewExtras = await viewExtras(database, accountId, botId);
			const live = new LiveView(
				(query, limit, ctx) => root.entries(query, limit, undefined, ctx),
				() => {
					const secrets = [...lastMaskValues(accountId)];
					return secrets.length > 0 ? { ...extras, mask: (text: string) => scrub(text, secrets) } : extras;
				},
			);
			live.version = Math.max(live.version, (await latestFrameVersion(pool, accountId, botId)) + 1);
			const watch = await root.watch(context);
			const entry: Hosted = {
				stopWatch: () => watch.stop(),
				stopCards: () => undefined,
				stopTools: () => undefined,
				writing: Promise.resolve(),
				responses: [],
				view: () => live.view,
				recentAcks: [],
			};
			hosted.set(botId, entry);
			const write = (frame: ServerFrame & { version: number }, kind: "view" | "ops") => {
				entry.writing = entry.writing
					.then(() => appendFrame(pool, accountId, botId, { version: frame.version, kind, frame: encodeFrame(frame) }))
					.catch((error: unknown) => console.error(`bot ${botId}: a frame was not stored`, error));
				return entry.writing;
			};
			live.update(watch.value);
			await live.startAtInput(context);
			live.refresh();
			await write({ type: "view", botId, version: live.version, view: live.view }, "view");
			watch.start(async (call) => {
				if (call.kind !== "value") return;
				const delivery = live.update(call.value);
				if (delivery) await write({ ...delivery, botId } as ServerFrame & { version: number }, delivery.type);
			});
			let refreshing = Promise.resolve();
			entry.stopCards = config.fanout.subscribe(topics.botCards(botId), () => {
				refreshing = refreshing
					.then(async () => {
						extras = await viewExtras(database, accountId, botId);
						const delivery = live.refresh();
						if (delivery) await write({ ...delivery, botId } as ServerFrame & { version: number }, delivery.type);
					})
					.catch((error: unknown) => console.error(`bot ${botId}: cards were not refreshed`, error));
			});
			let rebuilding = Promise.resolve();
			entry.stopTools = config.fanout.subscribe(topics.botTools(botId), () => {
				rebuilding = rebuilding
					.then(async () => registry.install((await extensionsOf(botId, accountId))[0]!))
					.catch((error: unknown) => console.error(`bot ${botId}: its apps were not reloaded`, error));
			});
		},

		async onWake(bot, wake) {
			const { botId, accountId } = bot;
			const status = wake.active ? "working" : "idle";
			const changed = await database.account(accountId, (sql) => setBotStatus(sql, accountId, botId, status));
			if (changed) await appendAccountEvent(pool, accountId, { kind: "bot-status", botId, status });
			const entry = hosted.get(botId);
			const reply = wake.active ? undefined : entry?.lastReply;
			const bySomeBot =
				reply !== undefined &&
				(await chainHop(database, accountId, botId)) > 0 &&
				(await database.account(accountId, (sql) => meta(sql, botId, "chain_intent"))) !== "result";
			const preview = reply && !bySomeBot ? previewLine(reply) : undefined;
			if (entry && !wake.active) {
				entry.lastReply = undefined;
				entry.quiet = false;
				entry.stopUpdates?.();
				entry.stopUpdates = undefined;
				entry.runsEnded = (entry.runsEnded ?? 0) + 1;
			}
			if (entry && wake.active && !entry.stopUpdates && entry.view)
				await startQuickUpdates(entry, accountId, botId).catch((error: unknown) =>
					console.error(`bot ${botId}: quick updates`, error),
				);
			if (preview && reply) {
				const at = Date.now();
				await database.account(accountId, async (sql) => {
					await noteActivity(sql, accountId, botId, preview, at);
					await noteBotSaid(sql, accountId, botId, reply);
				});
				await appendAccountEvent(pool, accountId, { kind: "bot-activity", botId, preview, at });
			}
			await storeWake(database, accountId, botId, wake);
			await rearmBot(routines, accountId, botId);
			if (wake.active) return;
			const computer = computers.get(botId);
			void (async () => {
				await computer?.finishRecording().catch((error: unknown) => console.error(`bot ${botId}: tab video`, error));
				await computer?.release();
			})();
			aliveAt.delete(botId);
			await database
				.account(accountId, async (sql) => {
					await sql.query("DELETE FROM bot_meta WHERE bot_id = $1 AND key IN ('progress_at', 'stuck_reminded')", [
						botId,
					]);
					const ids = JSON.parse((await meta(sql, botId, "once_secrets")) || "[]") as string[];
					if (ids.length === 0) return;
					await setMeta(sql, accountId, botId, "once_secrets", "");
					for (const id of ids) await vaultDelete(sql, accountId, id);
				})
				.catch((error: unknown) => console.error(`bot ${botId}: end of work`, error));
			const responses = entry?.responses.splice(0) ?? [];
			const deltas = usageByModel(responses);
			const steps = stepLines(responses);
			const stopReason = (responses.at(-1) as { stopReason?: string } | undefined)?.stopReason;
			if (deltas.length > 0)
				await (async () => {
					const plans = new Set(
						(await accountCredentials(database, config.kek, accountId).list())
							.filter((item) => item.type === "oauth")
							.map((item) => item.providerId),
					);
					await database.account(accountId, async (sql) => {
						const routine = JSON.parse((await meta(sql, botId, "routine_input")) || "null") as {
							routineId?: string;
						} | null;
						await recordUsage(
							sql,
							accountId,
							planCovered(deltas, plans).map((delta) => ({
								...delta,
								botId,
								...(routine?.routineId ? { routineId: routine.routineId } : {}),
							})),
						);
					});
				})().catch((error: unknown) => console.error(`bot ${botId}: usage`, error));
			const channels = config.channels;
			let goingOn = false;
			let byRoutine = false;
			const next = (delivering.get(botId) ?? Promise.resolve())
				.then(() => (channels ? deliverReplies(database, channels, bot) : undefined))
				.catch((error: unknown) => console.error(`bot ${botId}: chat replies`, error))
				.then(() => fallBack(fallBackConfig, bot))
				.catch((error: unknown) => {
					console.error(`bot ${botId}: backup model`, error);
					return false;
				})
				.then(async (continued) => {
					if (continued) return { continued };
					const routineId = await routineOutcome(routines, bot, reply);
					byRoutine = routineId !== undefined;
					if (routineId || bySomeBot) return { routineId };
					const more = await checkFinished({ ...memoryConfig, pool, runner: config.runner }, bot, {
						reply,
						steps,
						stopReason,
					}).catch((error: unknown) => {
						console.error(`bot ${botId}: finish check`, error);
						return false;
					});
					goingOn = more;
					return { continued: more };
				})
				.then(async ({ routineId }: { routineId?: string; continued?: boolean } = {}) => {
					if (!routineId || !reply) return;
					const pages = await database.account(accountId, (sql) =>
						refreshRoutineWidgets(sql, accountId, `${botId}/${routineId}`, reply),
					);
					for (const page of pages)
						await appendAccountEvent(pool, accountId, { kind: "page", pageId: page.id, version: page.version });
				})
				.catch((error: unknown) => console.error(`bot ${botId}: routine outcome`, error))
				.then(() =>
					reply && !bySomeBot && !goingOn
						? notifyOwner(actions, accountId, botId, "finish", reply, byRoutine ? "routines" : "replies")
						: undefined,
				)
				.catch((error: unknown) => console.error(`bot ${botId}: notify`, error))
				.then(() => returnResults(messages, bot))
				.catch((error: unknown) => console.error(`bot ${botId}: bot results`, error))
				.then(async () =>
					learnFromRun(
						memoryConfig,
						bot,
						await database.account(accountId, (sql) => isOutside(sql, botId, RUN_KEY)),
						noteChecker(gateContext(actions, accountId, botId)),
					),
				)
				.catch((error: unknown) => console.error(`bot ${botId}: after run`, error))
				.then(async () => void (await reviewSkills({ ...memoryConfig, pool }, accountId, botId, steps)))
				.catch((error: unknown) => console.error(`bot ${botId}: skill review`, error))
				.then(async () => {
					if (goingOn) return;
					const handed = await database.account(accountId, (sql) =>
						dispatchReady(sql, accountId, { justFinished: botId }),
					);
					if (handed.length > 0) await appendAccountEvent(pool, accountId, { kind: "board" }).catch(() => undefined);
					for (const { ticket, botId: to } of handed)
						await wakeRun(pool, config.runner(), accountId, to, {
							requestId: `ticket:${ticket.id}:${ticket.updatedAt}`,
							content: ticketPrompt(ticket, "The board"),
							whenBusy: "followUp",
						});
				})
				.catch((error: unknown) => console.error(`bot ${botId}: board`, error));
			delivering.set(botId, next);
			await next;
			if (delivering.get(botId) === next) delivering.delete(botId);
		},

		async onClose(bot) {
			modelRefresh.get(bot.botId)?.();
			modelRefresh.delete(bot.botId);
			progressAt.delete(bot.botId);
			aliveAt.delete(bot.botId);
			await computers.get(bot.botId)?.release();
			computers.delete(bot.botId);
			const entry = hosted.get(bot.botId);
			hosted.delete(bot.botId);
			if (!entry) return;
			entry.stopUpdates?.();
			entry.stopUpdates = undefined;
			entry.runsEnded = (entry.runsEnded ?? 0) + 1;
			entry.stopCards();
			entry.stopTools();
			await entry.stopWatch();
			await entry.writing;
		},
	};
}

const maskCache = new Map<string, { at: number; values: Promise<readonly string[]>; last: readonly string[] }>();

function maskValues(database: Database, kek: CryptoKey, accountId: string): () => Promise<readonly string[]> {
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

function lastMaskValues(accountId: string): readonly string[] {
	return maskCache.get(accountId)?.last ?? [];
}
