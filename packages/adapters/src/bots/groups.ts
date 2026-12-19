import { accountModels, botModel, restingText, type ModelsConfig, SettingsStore } from "@heygofer/core/bots";
import {
	addressees,
	GROUP_EVENT,
	GROUP_TURN_BUDGET,
	groupEntries,
	groupOf,
	GroupTurns,
	handoffTarget,
	namedIn,
	pageOf,
	ROUTE_CONTEXT,
	type RouteMember,
	routedMember,
	routePrompt,
	splitHandoff,
	type TurnAnswer,
} from "@heygofer/core/groups";
import { reachedCap } from "@heygofer/core/billing";
import { modelHelper } from "@heygofer/core/memory";
import { AccountState, readDoc } from "@heygofer/core/account";
import { type Reactions, splitAttachments } from "@heygofer/core/threads";
import { accountCredentials } from "@heygofer/core/vault";
import { appendAccountEvent, LeaseHeldError, publish, topics, withLease } from "@heygofer/db";
import type { ConversationView } from "@heygofer/protocol";
import type { Database } from "@heygofer/ports";
import type pg from "pg";

export interface BotGroupsConfig {
	pool: pg.Pool;
	database: Database;
	models: ModelsConfig;
	kek: CryptoKey;
}

const TURN_MS = 120_000;
const ROUTE_MS = 15_000;
const GROUP_LEASE_MS = 60_000;

const leaseKey = (groupId: string) => `group:${groupId}`;

export async function groupRunning(pool: pg.Pool, groupId: string): Promise<boolean> {
	const { rows } = await pool.query("SELECT 1 FROM leases WHERE key = $1 AND expires_at > now()", [leaseKey(groupId)]);
	return rows.length > 0;
}

export const GROUP_REACTIONS = "group-reactions";

export async function groupView(
	config: BotGroupsConfig,
	accountId: string,
	groupId: string,
	before?: string,
	limit = 50,
): Promise<ConversationView> {
	const entries = await config.database.account(accountId, async (sql) =>
		groupEntries(
			sql,
			groupId,
			(await readDoc<Record<string, Reactions>>(sql, accountId, GROUP_REACTIONS, () => ({})))[groupId] ?? {},
		),
	);
	return pageOf(entries, await groupRunning(config.pool, groupId), before, limit);
}

export async function groupChanged(config: BotGroupsConfig, accountId: string, groupId: string): Promise<void> {
	await publish(config.pool, { topic: topics.group(groupId) });
	const group = await config.database.account(accountId, (sql) => groupOf(sql, accountId, groupId));
	if (group) await appendAccountEvent(config.pool, accountId, { kind: "group", group });
}

export async function runGroup(
	config: BotGroupsConfig,
	accountId: string,
	groupId: string,
	text: string,
	posted = text,
): Promise<boolean> {
	const group = await config.database.account(accountId, (sql) => groupOf(sql, accountId, groupId));
	if (!group) return false;
	try {
		await withLease(config.pool, leaseKey(groupId), { ttlMs: GROUP_LEASE_MS }, async () => {
			const turns = new GroupTurns(config.database, accountId);
			await turns.post(groupId, "user", posted);
			const { rows } = await config.database.account(accountId, (sql) =>
				sql.query<{ id: string; name: string }>(
					"SELECT id, name FROM bots WHERE id IN (SELECT jsonb_array_elements_text($1::jsonb))",
					[JSON.stringify(group.memberIds)],
				),
			);
			const names = new Map(rows.map((row) => [row.id, row.name] as const));
			await groupChanged(config, accountId, groupId);
			const resting = new Set(
				await config.database.account(accountId, async (sql) => {
					const out: string[] = [];
					for (const id of group.memberIds)
						if ((await restingText(sql, accountId, id)) || (await reachedCap(sql, accountId, id, true))) out.push(id);
					return out;
				}),
			);
			const members = group.memberIds.filter((id) => !resting.has(id)).map((id) => ({ id, name: names.get(id) ?? id }));
			const queue = addressees(text, members, group.leadId);
			if (queue.length === 0)
				await turns.post(
					groupId,
					GROUP_EVENT,
					"Nobody here can answer now: each bot is paused, archived or at its usage cap.",
				);
			const addressed = new Set(/@/.test(text) ? queue : []);
			if (group.autoAnswer && namedIn(text, members).length === 0 && members.length > 1) {
				const picked = await pickAnswerer(config, accountId, groupId, group.leadId, members, names, text);
				if (picked) {
					queue.splice(0, queue.length, picked);
					addressed.add(picked);
					await turns.post(groupId, GROUP_EVENT, `Auto answer picked ${names.get(picked) ?? picked}`);
					await groupChanged(config, accountId, groupId);
				}
			}
			for (let taken = 0; queue.length > 0 && taken < GROUP_TURN_BUDGET; taken++) {
				const member = queue.shift()!;
				const windingDown = taken >= GROUP_TURN_BUDGET - 2;
				const turn = await turns.requestTurn(
					groupId,
					member,
					{
						since: 0,
						peers: group.memberIds.filter((id) => id !== member).map((id) => names.get(id) ?? id),
						deadline: Date.now() + TURN_MS,
						windingDown,
					},
					(asked, request) =>
						groupTurn(config, accountId, asked, {
							group: group.name,
							peers: request.peers,
							since: request.since.map((message) => ({
								author: message.author === "user" ? "Owner" : (names.get(message.author) ?? message.author),
								text: message.text,
							})),
							windingDown: request.windingDown,
							addressed: addressed.has(asked),
						}),
				);
				const next = turn.handoff ? handoffTarget(turn.handoff, member, members) : undefined;
				if (next && !windingDown) {
					await turns.post(
						groupId,
						GROUP_EVENT,
						`${names.get(member) ?? member} handed the next step to ${names.get(next) ?? next}`,
					);
					addressed.add(next);
					queue.unshift(next);
				}
				await groupChanged(config, accountId, groupId);
			}
		});
	} catch (error) {
		if (error instanceof LeaseHeldError) return false;
		throw error;
	}
	await groupChanged(config, accountId, groupId);
	return true;
}

async function pickAnswerer(
	config: BotGroupsConfig,
	accountId: string,
	groupId: string,
	leadId: string,
	members: readonly { id: string; name: string }[],
	names: ReadonlyMap<string, string>,
	text: string,
): Promise<string | undefined> {
	try {
		const { route, model, history } = await config.database.account(accountId, async (sql) => {
			const route: RouteMember[] = [];
			for (const member of members) {
				const settings = await new SettingsStore(sql, accountId, member.id).read();
				route.push({ id: member.id, name: member.name, ...(settings.purpose ? { purpose: settings.purpose } : {}) });
			}
			const judge = (await new AccountState(sql, accountId).profile()).helperModels.groupJudge;
			const { rows } = await sql.query<{ author: string; text: string }>(
				"SELECT author, text FROM group_messages WHERE group_id = $1 AND author <> $2 ORDER BY seq DESC LIMIT $3",
				[groupId, GROUP_EVENT, ROUTE_CONTEXT + 1],
			);
			const history = rows.reverse().map((row) => ({ ...row, text: splitAttachments(row.text).text }));
			return { route, model: judge ?? (await botModel(sql, leadId)), history };
		});
		if (!model) return undefined;
		const recent = history.slice(0, -1).map((row) => ({
			author: row.author === "user" ? "Owner" : (names.get(row.author) ?? row.author),
			text: row.text,
		}));
		const { system, user } = routePrompt(route, recent, text);
		const helper = modelHelper(
			accountModels(config.models, accountCredentials(config.database, config.kek, accountId)),
			model,
		);
		let timer: ReturnType<typeof setTimeout> | undefined;
		const answer = await Promise.race([
			helper(system, user),
			new Promise<string>((resolve) => (timer = setTimeout(() => resolve("LEAD"), ROUTE_MS))),
		]).finally(() => clearTimeout(timer));
		return routedMember(answer, route);
	} catch {
		return undefined;
	}
}

export async function groupTurn(
	config: BotGroupsConfig,
	accountId: string,
	botId: string,
	input: {
		group: string;
		peers: string[];
		since: { author: string; text: string }[];
		windingDown: boolean;
		addressed?: boolean;
	},
): Promise<TurnAnswer> {
	const { settings, model } = await config.database.account(accountId, async (sql) => ({
		settings: await new SettingsStore(sql, accountId, botId).read(),
		model: await botModel(sql, botId),
	}));
	if (!model) throw new Error("this bot's model is unavailable");
	const helper = modelHelper(
		accountModels(config.models, accountCredentials(config.database, config.kek, accountId)),
		model,
	);
	const system = [
		`You are ${settings.name}${settings.purpose ? `, ${settings.purpose}` : ""}.`,
		...(settings.instructions ? [settings.instructions] : []),
		`You are in the group chat "${input.group}" with ${input.peers.join(", ")} and the owner.`,
		`Your name is ${settings.name}. In the transcript, lines starting "${settings.name}:" are your own earlier messages and "Owner:" is the owner. Speak only as yourself: never take another member's name or answer for them, and do not start your message with a name label.`,
		input.windingDown ? "The group's turns are almost spent: wrap up briefly." : "",
		input.addressed
			? "The owner addressed you (by name, or everyone): reply to the group yourself; do not PASS."
			: "Reply with your message to the group, or with exactly PASS if you have nothing to add.",
		input.windingDown
			? ""
			: "When the next step is another member's job, end your message with a last line `HANDOFF: <their name>` and they get the next turn.",
	]
		.filter(Boolean)
		.join("\n\n");
	const transcript = `${input.since.map((message) => `${message.author}: ${message.text}`).join("\n")}\n\n(Your turn now, ${settings.name}.)`;
	const raw = (await helper(system, transcript)).trim();
	const text = raw.toLowerCase().startsWith(`${settings.name.toLowerCase()}:`)
		? raw.slice(settings.name.length + 1).trim()
		: raw;
	if (/^pass\.?$/i.test(text) || !text) return { pass: true };
	const { reply: said, handoff } = splitHandoff(text);
	return { reply: said || `Over to ${handoff}.`, ...(handoff ? { handoff } : {}) };
}
