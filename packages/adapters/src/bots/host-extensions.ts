import { desktopExec } from "../desktop/desktop.ts";
import { transcribeFile } from "../meetings/index.ts";
import { publicOnlyFetch } from "../network/public-fetch.ts";
import { wakeRun } from "../runs/wake.ts";
import { NoVoiceKey } from "../voice/index.ts";
import { OTHERS_KEY, RUN_KEY, cardsChanged, gateContext, postFiles } from "./actions.ts";
import { ALONGSIDE } from "./alongside.ts";
import { checkedComputerTool, computerAllowed } from "./bot-computer.ts";
import { sendProgress } from "./channels.ts";
import { botCodingTool } from "./coding.ts";
import { followComputerUse } from "./computer-model.ts";
import { accountConnectors, botApps, checkBotTool } from "./connectors.ts";
import { fleetDeps } from "./fleet.ts";
import type { HostContext } from "./host-context.ts";
import { PROGRESS_GAP_MS, context, maskValues } from "./host-context.ts";
import { helperOf, memoryAgent } from "./memory.ts";
import { chainHop, otherBots, sendBotMessage } from "./messages.ts";
import { myComputerTool } from "./my-computer.ts";
import { myScreenTools } from "./my-screen.ts";
import { botPreparedTools, observerExtension } from "./nudges.ts";
import { ownerCards } from "./owner-cards.ts";
import { purchaseCredential } from "./payments.ts";
import { rearmBot, routinesChanged, runGrant } from "./routines.ts";
import { updateOwnSettings } from "./self-settings.ts";
import { botVaultTools } from "./vault.ts";
import { AccountState, readAccount } from "@bots/core/account";
import { actionsTool, recentActions } from "@bots/core/actions";
import {
	approvalSettings,
	computerChecker,
	gate,
	isOutside,
	markOutside,
	noteChecker,
	rulesTool,
	siteChecker,
} from "@bots/core/approvals";
import { billingState, usageTool } from "@bots/core/billing";
import { boardTool, ticketPrompt } from "@bots/core/board";
import { type BotAgent, botExtensions, choosableTools } from "@bots/core/agent";
import { SettingsStore, accountModels, botModel, meta, setMeta, talkingStyleOf, updateBotTool } from "@bots/core/bots";
import { chatMessages, progressLine, inboxTools } from "@bots/core/channels";
import { forgetPageOf, readSavedSteps, savedStepsText } from "@bots/core/computers";
import {
	availableImageModels,
	botKnowledge,
	botOutput,
	getFile,
	imageTool,
	readFileTool,
	voiceNoteTool,
} from "@bots/core/files";
import { fleetTools, messageBotTool, startHelperTool, teamText } from "@bots/core/groups";
import { meetingsTool } from "@bots/core/meetings";
import { pageTools } from "@bots/core/pages";
import {
	bankAccounts,
	bankAccountsTool,
	buyTool,
	checkLimits,
	fillCardTool,
	financeAvailable,
	paymentsAvailable,
} from "@bots/core/payments";
import { myRoutinesTool } from "@bots/core/routines";
import { prepareSkill, skillTools } from "@bots/core/skills";
import { addCard, addReaction, isKept, isQuiet, latestOwnerEntry, patchCard, reactTool } from "@bots/core/threads";
import { accountCredentials } from "@bots/core/vault";
import { appendAccountEvent } from "@bots/db";
import type { ToolRegistration } from "@knightcode/durable";

export function hostExtensions(ctx: HostContext) {
	const {
		pool,
		config,
		database,
		files,
		connectors,
		actions,
		routines,
		memoryConfig,
		nudges,
		observers,
		messages,
		hosted,
		settingsOf,
		choices,
		progressAt,
		answeringRequests,
		aliveAt,
		computerOf,
	} = ctx;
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
				reactTool(async (conversationId, emoji) => {
					const harness = config.runner().held(botId)?.harness;
					const conversation = await harness?.conversation(conversationId as never, context).catch(() => undefined);
					const page = await conversation?.entries({ order: "descending" }, 40, undefined, context);
					const entryId = page ? latestOwnerEntry(page.items) : undefined;
					if (!entryId) return "nothing";
					const rows = await database.account(accountId, async (sql) => {
						const reactions = JSON.parse((await meta(sql, botId, "reactions")) || "{}");
						await setMeta(sql, accountId, botId, "reactions", JSON.stringify(addReaction(reactions, entryId, emoji)));
						return chatMessages(sql, botId);
					});
					await cardsChanged(pool, botId);
					let chat: (typeof rows)[number] | undefined;
					for (const row of rows) {
						const submission = await harness?.submission(row.submissionId as never, context);
						const record = await submission?.status(context);
						if (record?.type === "input" && String(record.entry) === entryId) {
							chat = row;
							break;
						}
					}
					if (!chat) return "reacted";
					const shown = await config.channels?.senders[chat.link.channel]
						.react?.(chat.link, chat.messageId, emoji)
						.catch(() => false);
					return shown ? "reacted" : "unseen";
				}),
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
				usageTool({ database, accountId }),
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
								routineId: string;
								conversationId?: string;
							} | null;
							if (beside?.conversationId === conversationId)
								return {
									requestId: beside.requestId,
									routineId: beside.routineId,
									test: false,
									lane: "alongside" as const,
								};
							if (chat !== undefined && conversationId !== chat) return undefined;
							const pending = JSON.parse((await meta(sql, botId, "routine_input")) || "null") as {
								requestId: string;
								routineId: string;
								submission?: string;
								run?: { test?: boolean };
							} | null;
							return pending?.submission
								? {
										requestId: pending.requestId,
										routineId: pending.routineId,
										test: pending.run?.test === true,
										lane: "chat" as const,
									}
								: undefined;
						});
					},
					...(connectors
						? {
								appEvents: async (app: string) => {
									const own = accountConnectors(connectors, config.kek, accountId);
									const entries = await own.catalog({ ids: (await settingsOf(botId, accountId)).appIds ?? [] });
									const wanted = app.toLowerCase();
									const entry = entries.find(
										(one) =>
											one.connection?.status === "connected" &&
											(one.id.toLowerCase() === wanted || one.name.toLowerCase() === wanted),
									);
									return entry
										? { appId: entry.id, name: entry.name, events: await own.appEvents(entry.id) }
										: undefined;
								},
							}
						: {}),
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

	return { extensionsOf };
}
