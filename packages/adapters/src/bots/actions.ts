import type { Approval } from "@bots/protocol";
import type { WriteAdapter } from "@bots/core/actions";
import {
	APPROVAL_TTL_MS,
	approvalSettings,
	botApprovals,
	clientApproval,
	type GateContext,
	clearOutside,
	isOutside,
	markOutside,
	type OutsideSource,
	RULES_ACTION,
	updateApprovalSettings,
} from "@bots/core/approvals";
import { accountModels, botModel, meta, type ModelsConfig, noteOwnerRequest } from "@bots/core/bots";
import type { PostFiles } from "@bots/core/files";
import { chatsWaitingAfterCard } from "@bots/core/channels";
import { PURCHASE_ACTION, PURCHASE_PASS_MS } from "@bots/core/computers";
import { addHostEntry, cardAnswerNote, hostEntries, type ViewExtras } from "@bots/core/threads";
import type { ConnectorsConfig } from "@bots/core/connectors";
import { accountCredentials } from "@bots/core/vault";
import { appendAccountEvent, publish, topics } from "@bots/db";
import { type Database, jobKeys, type Sql } from "@bots/ports";
import type { JobAdder } from "../providers/jobs/graphile/index.ts";
import type { Harness } from "@knightcode/durable";
import type pg from "pg";
import { type BotChannelsConfig, emailWriteAdapter, tellWaitingChats } from "./channels.ts";
import { commentAsApp, type GithubAppConfig } from "../providers/source-control/github/index.ts";
import { connectorAdapter } from "./connectors.ts";
import { FLEET_ACTIONS, fleetAdapter } from "./fleet.ts";
import { type BotPaymentsConfig, purchaseAdapter, verifySpend } from "./payments.ts";
import { COMPUTER_ALLOWED_KEY, computerUseAdapter } from "./bot-computer.ts";
import { runGrant } from "./routines.ts";
import { ALLOW_SITE_ACTION, vaultAllowSiteAdapter, vaultCallAdapter } from "./vault.ts";
import { codingRunAdapter, type CodingStartConfig } from "./coding.ts";
import { type BotMeetingsConfig, meetingJoinAdapter } from "../meetings/index.ts";
import { addInboxItem, notifyOwner, type PushKeys } from "./inbox.ts";

export const RUN_KEY = "current-run";

export const OTHERS_KEY = "current-run:others";

export async function markFromOthers(sql: Sql, accountId: string, botId: string, source: OutsideSource): Promise<void> {
	if (!(await laneWorking(sql, botId))) await clearOutside(sql, botId, [RUN_KEY, OTHERS_KEY, COMPUTER_ALLOWED_KEY]);
	await markOutside(sql, accountId, botId, RUN_KEY, source);
	await markOutside(sql, accountId, botId, OTHERS_KEY, source);
}

export interface BotActionsConfig {
	pool: pg.Pool;
	database: Database;
	models: ModelsConfig;
	kek: CryptoKey;
	adapters?: ReadonlyMap<string, WriteAdapter>;
	connectors?: ConnectorsConfig;
	channels?: BotChannelsConfig;
	githubApp?: GithubAppConfig;
	harnessOf?(botId: string): Harness | undefined;
	jobs: Pick<JobAdder, "add" | "remove">;
	tellBot?(accountId: string, botId: string, note: string, requestId: string): Promise<void>;
	push?: PushKeys;
	payments?: BotPaymentsConfig;
	devVaultOrigins?: readonly string[];
	coding?: CodingStartConfig;
	meetings?: BotMeetingsConfig;
}

export const DELIVERY_BACKUP_MS = 2 * 60_000;

const NOT_SET_UP: Record<string, string> = {
	"email.send": "email sending is not set up",
	"github.comment": "The GitHub App is not set up.",
	"coding.run": "Coding runs are not set up.",
	"meeting.join": "Joining calls is not set up here.",
};

export function adapterFor(
	config: BotActionsConfig,
	accountId: string,
	botId: string,
	tool: string,
): WriteAdapter | undefined {
	const registered = config.adapters?.get(tool);
	if (registered) return registered;
	if (tool === "email.send" && config.channels)
		return emailWriteAdapter(config.channels.senders, config.database, accountId, botId);
	if (tool === "github.comment" && config.githubApp)
		return githubCommentAdapter(config.database, config.githubApp, accountId);
	if (tool === "computer.use") return computerUseAdapter(config, accountId, botId);
	if (tool === PURCHASE_ACTION) return purchaseConfirmedAdapter(config, accountId, botId);
	if (tool === RULES_ACTION) return rulesAdapter(config, accountId);
	if (tool === "vault.call") return vaultCallAdapter(config, accountId, botId);
	if (tool === ALLOW_SITE_ACTION) return vaultAllowSiteAdapter(config, accountId, botId);
	if (tool === "coding.run" && config.coding) return codingRunAdapter(config.coding, accountId, botId);
	if (tool === "meeting.join" && config.meetings?.provider)
		return meetingJoinAdapter(config.meetings.provider, config.database, accountId, botId);
	if (tool === "payments.purchase" && config.payments)
		return purchaseAdapter(config.payments, config, accountId, botId);
	if ((FLEET_ACTIONS as readonly string[]).includes(tool)) return fleetAdapter(config, accountId, botId, tool);
	const reason = NOT_SET_UP[tool];
	if (reason) return { id: tool, kind: "neither", send: async () => ({ ok: false, error: reason, retryable: false }) };
	return config.connectors ? connectorAdapter(config.connectors, config, accountId, botId, tool) : undefined;
}

function purchaseConfirmedAdapter(config: BotActionsConfig, accountId: string, botId: string): WriteAdapter {
	return {
		id: PURCHASE_ACTION,
		kind: "neither",
		send: async (action) => {
			await config.tellBot?.(
				accountId,
				botId,
				cardAnswerNote(
					`The owner confirmed "${action.intent.title}". Take the order's last step now (it is allowed for the next ${PURCHASE_PASS_MS / 60_000} minutes), then tell them it is placed, with the confirmation the site shows.`,
				),
				`purchase-confirmed:${action.id}`,
			);
			return { ok: true, confirmed: true };
		},
	};
}

function rulesAdapter(config: BotActionsConfig, accountId: string): WriteAdapter {
	return {
		id: RULES_ACTION,
		kind: "idempotent",
		send: async (action) => {
			const args = action.intent.args as { before: string; rules: string };
			try {
				return await config.database.account(accountId, async (sql) => {
					const current = ((await approvalSettings(sql, accountId)).rules ?? "").trim();
					if (current === args.rules) return { ok: true as const };
					if (current !== args.before)
						return {
							ok: false as const,
							error: "The rules changed after this was proposed; ask the owner again with the rules as they are now.",
							retryable: false,
						};
					await updateApprovalSettings(sql, accountId, { rules: args.rules });
					return { ok: true as const };
				});
			} catch (error) {
				return { ok: false, error: error instanceof Error ? error.message : String(error) };
			}
		},
	};
}

function githubCommentAdapter(database: Database, app: GithubAppConfig, accountId: string): WriteAdapter {
	return {
		id: "github.comment",
		kind: "neither",
		send: async (action) => {
			const args = action.intent.args as { repo: string; number: number; body: string };
			const { rows } = await database.account(accountId, (sql) =>
				sql.query<{ installation_id: string }>("SELECT installation_id FROM source_control_installations LIMIT 1"),
			);
			if (!rows[0]) return { ok: false, error: "The owner has not installed the GitHub App." };
			try {
				await commentAsApp(app, {
					installationId: rows[0].installation_id,
					repo: args.repo,
					number: args.number,
					body: args.body,
				});
				return { ok: true, confirmed: true };
			} catch (error) {
				return { ok: false, error: error instanceof Error ? error.message : String(error) };
			}
		},
	};
}

export function gateContext(config: BotActionsConfig, accountId: string, botId: string): GateContext {
	const { database } = config;
	return {
		database,
		accountId,
		botId,
		outside: () => database.account(accountId, (sql) => isOutside(sql, botId, RUN_KEY)),
		runGrant: async () => {
			const harness = config.harnessOf?.(botId);
			return harness ? runGrant(database, harness, accountId, botId) : undefined;
		},
		reviewer: async () => {
			const model = await database.account(accountId, (sql) => botModel(sql, botId));
			return (
				model && { models: accountModels(config.models, accountCredentials(database, config.kek, accountId)), model }
			);
		},
		adapterFor: (tool) => adapterFor(config, accountId, botId, tool),
		...(config.payments
			? {
					verifySpend: (digest: string, assertion: unknown) =>
						verifySpend(database, config.payments!.appOrigin, accountId, digest, assertion),
				}
			: {}),
		queueDelivery: (actionId) =>
			config.jobs.add(
				"action-delivery",
				{ botId, accountId, actionId },
				{ jobKey: jobKeys.actionDelivery(botId, actionId), runAt: new Date(Date.now() + DELIVERY_BACKUP_MS) },
			),
		settled: (actionId) => config.jobs.remove(jobKeys.actionDelivery(botId, actionId)),
		...(config.tellBot
			? {
					failed: (intent, error, outcome) =>
						config.tellBot!(
							accountId,
							botId,
							cardAnswerNote(
								outcome === "unknown"
									? `"${intent.title}" was allowed, but it was cut off while being sent (${error}), and whether it went through is unknown. It will not be sent again on its own. Tell the owner it may have run, so they can check before asking again.`
									: `"${intent.title}" was allowed but could not be done: ${error}. Tell the owner it did not happen.`,
							),
							`action-failed:${crypto.randomUUID()}`,
						),
				}
			: {}),
		...(config.tellBot
			? {
					done: async (intent) => {
						const waiting = await database.account(accountId, (sql) => chatsWaitingAfterCard(sql, botId));
						if (!waiting) return;
						await config.tellBot!(
							accountId,
							botId,
							cardAnswerNote(`"${intent.title}" was allowed and is done. Tell the owner in one short line.`),
							`action-done:${crypto.randomUUID()}`,
						);
					},
				}
			: {}),
		waiting: async (title, approval) => {
			await addInboxItem(config, accountId, { kind: "approval", botId, title, approvalId: approval.id });
			await cardsChanged(config.pool, botId);
			await appendAccountEvent(config.pool, accountId, { kind: "approval", approval });
			await notifyOwner(config, accountId, botId, "input", title);
			const purchase = approval.action.spend !== undefined || approval.why?.kind === "spend";
			if (config.channels)
				await tellWaitingChats(
					config.database,
					config.channels,
					accountId,
					botId,
					title,
					purchase ? false : "approval",
					purchase ? [] : ["Yes", "No"],
				);
		},
	};
}

export async function ownerSpoke(
	database: Database,
	accountId: string,
	botId: string,
	text: string,
	answered?: string,
): Promise<void> {
	await database.account(accountId, async (sql) => {
		await noteOwnerRequest(sql, accountId, botId, text, answered);
		await sql.query("DELETE FROM bot_meta WHERE bot_id = $1 AND key IN ('chain_hop', 'chain_intent')", [botId]);
		if (!(await laneWorking(sql, botId))) await clearOutside(sql, botId, [RUN_KEY, OTHERS_KEY, COMPUTER_ALLOWED_KEY]);
	});
}

async function laneWorking(sql: Sql, botId: string): Promise<boolean> {
	const { rows } = await sql.query<{ key: string; value: string }>(
		"SELECT key, value FROM bot_meta WHERE bot_id = $1 AND key IN ('status', 'alongside_routine')",
		[botId],
	);
	return rows.some(
		(row) => (row.key === "status" && row.value === "working") || (row.key === "alongside_routine" && row.value),
	);
}

export function cardsChanged(pool: pg.Pool, botId: string): Promise<void> {
	return publish(pool, { topic: topics.botCards(botId) });
}

export function postFiles(
	config: Pick<BotActionsConfig, "pool" | "database">,
	accountId: string,
	botId: string,
	answering?: (from?: { conversationId: string }) => Promise<string[]>,
): PostFiles {
	return async (text, attachments, from) => {
		const answers = answering ? await answering(from) : [];
		await config.database.account(accountId, (sql) =>
			addHostEntry(sql, accountId, botId, {
				kind: "message",
				id: `files-${crypto.randomUUID()}`,
				role: "assistant",
				text,
				createdAt: Date.now(),
				attachments,
				...(answers.length ? { answers } : {}),
			}),
		);
		await cardsChanged(config.pool, botId);
	};
}

export async function viewExtras(database: Database, accountId: string, botId: string): Promise<ViewExtras> {
	return database.account(accountId, async (sql) => {
		const approvals = await botApprovals(sql, botId);
		const cards = approvals.map((approval) => ({
			kind: "card" as const,
			id: `approval-${approval.id}`,
			createdAt: approval.expiresAt - APPROVAL_TTL_MS,
			card: { type: "approval" as const, approval: clientApproval(approval) as Approval },
		}));
		const cleared = await meta(sql, botId, "cleared_at");
		return {
			entries: [...(await hostEntries(sql, botId)), ...cards],
			reactions: JSON.parse((await meta(sql, botId, "reactions")) || "{}"),
			...(cleared ? { clearedAt: Number(cleared) } : {}),
		};
	});
}
