import {
	type BotActionsConfig,
	type BotRoutinesConfig,
	type BotRunner,
	armBankRenewal,
	checkCoding,
	checkStuck,
	type BotComputersConfig,
	type BotNudgesConfig,
	computerAlarm,
	DELIVERY_BACKUP_MS,
	fireDue,
	flushPushes,
	gateContext,
	rearmBot,
	runNudges,
} from "@bots/adapters";
import type { JobHandlers } from "@bots/adapters/providers/jobs/graphile";
import { getAction } from "@bots/core/actions";
import { deliverAction } from "@bots/core/approvals";
import { type AccountConnectors, indexPlugins, REVOKE_RETRY_MS } from "@bots/core/connectors";
import { isDeleted } from "@bots/core/auth";
import { type FinanceConfig, renewBankLinks } from "@bots/core/payments";
import { jobKeys } from "@bots/ports";

export const CRONTAB = "17 4 * * * plugin-index";

export interface JobRecord {
	ran(name: string): void;
}

export interface ConnectorJobs {
	connectors(accountId: string): AccountConnectors;
	fetch?: typeof fetch;
}

export function jobHandlers(
	record: JobRecord,
	runner: Pick<BotRunner, "wake">,
	actions?: BotActionsConfig,
	connectors?: ConnectorJobs,
	routines?: BotRoutinesConfig,
	finance?: FinanceConfig,
	computers?: BotComputersConfig,
	nudges?: BotNudgesConfig,
): JobHandlers {
	return {
		"no-op": async ({ note }) => {
			console.info(`no-op job: ${note}`);
			record.ran("no-op");
		},
		"bot-alarm": async ({ botId, accountId }) => {
			if (routines) await fireDue(routines, accountId, botId);
			if (actions) await checkStuck(actions, accountId, botId).catch((error: unknown) => console.error(`bot ${botId}: stuck check`, error));
			if (actions?.coding) await checkCoding(actions.coding, accountId, botId).catch((error: unknown) => console.error(`bot ${botId}: coding check`, error));
			await runner.wake(botId, accountId, async (bot) => bot.harness.resume());
			if (routines) await rearmBot(routines, accountId, botId);
			record.ran("bot-alarm");
		},
		"action-delivery": async ({ botId, accountId, actionId }) => {
			if (!actions) throw new Error("action-delivery needs the actions configuration");
			const context = gateContext(actions, accountId, botId);
			const state = await deliverAction(context, actionId);
			const kind = context.adapterFor((await getActionTool(actions, accountId, actionId)) ?? "")?.kind;
			if (state === "pending" || (state === "unknown" && kind !== undefined && kind !== "neither"))
				await actions.jobs.add("action-delivery", { botId, accountId, actionId }, { jobKey: jobKeys.actionDelivery(botId, actionId), runAt: new Date(Date.now() + DELIVERY_BACKUP_MS) });
			record.ran("action-delivery");
		},
		"plugin-index": async () => {
			if (!actions) throw new Error("plugin-index needs the database");
			const stored = await indexPlugins(actions.database, connectors?.fetch);
			console.info(`plugin index: ${stored} plugins`);
			record.ran("plugin-index");
		},
		"connector-revoke": async ({ accountId }) => {
			if (!actions || !connectors) throw new Error("connector-revoke needs the connectors");
			if (await actions.database.system("connector revoke: deleted?", (sql) => isDeleted(sql, accountId))) return record.ran("connector-revoke");
			if (!(await connectors.connectors(accountId).revokeLeftovers()))
				await actions.jobs.add("connector-revoke", { accountId }, { jobKey: jobKeys.connectorRevoke(accountId), runAt: new Date(Date.now() + REVOKE_RETRY_MS) });
			record.ran("connector-revoke");
		},
		"app-triggers": async ({ accountId }) => {
			if (!connectors) throw new Error("app-triggers needs the connectors");
			await connectors.connectors(accountId).syncAppTriggers();
			record.ran("app-triggers");
		},
		"push-flush": async ({ accountId }) => {
			if (!actions) throw new Error("push-flush needs the actions configuration");
			await flushPushes(actions, accountId);
			record.ran("push-flush");
		},
		"bank-renewal": async ({ accountId }) => {
			if (!actions || !finance) throw new Error("bank-renewal needs bank data");
			if (await actions.database.system("bank renewal: deleted?", (sql) => isDeleted(sql, accountId))) return record.ran("bank-renewal");
			await armBankRenewal(finance, actions.jobs, accountId, await renewBankLinks(finance, accountId));
			record.ran("bank-renewal");
		},
		nudges: async ({ botId, accountId }) => {
			if (!nudges) throw new Error("nudges needs the preparation configuration");
			if (await nudges.database.system("nudges: deleted?", (sql) => isDeleted(sql, accountId))) return record.ran("nudges");
			await runNudges(nudges, accountId, botId);
			record.ran("nudges");
		},
		"computer-alarm": async ({ computer }) => {
			if (!computers) throw new Error("computer-alarm needs the computers");
			await computerAlarm(computers, computer);
			record.ran("computer-alarm");
		},
	};
}

async function getActionTool(actions: BotActionsConfig, accountId: string, actionId: string): Promise<string | undefined> {
	return (await actions.database.account(accountId, (sql) => getAction(sql, actionId)))?.intent.tool;
}
