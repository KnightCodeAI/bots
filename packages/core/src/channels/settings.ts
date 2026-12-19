import type { Channels, ChannelLink as ProtocolChannelLink } from "@heygofer/protocol";
import type { Sql } from "@heygofer/ports";
import { markOnboarding } from "../account/account.ts";
import { readDoc, updateDoc } from "../account/docs.ts";
import { BotError } from "../bots/bots.ts";
import type { ChannelId } from "./contract.ts";
import { accountAddress } from "./mail-addresses.ts";
import { issueLinkCode, lockChat, setLink, stillLinked, unlink } from "./linking.ts";

type Extras = Record<string, { rules?: string; title?: string }>;
const EXTRAS = "channel-links";
const noExtras = (): Extras => ({});

export async function channels(sql: Sql, accountId: string, mailDomain?: string): Promise<Channels> {
	const links = await sql.query<{
		channel: Exclude<ChannelId, "api">;
		external_chat: string;
		bot_id: string | null;
		mode: string;
		created_at: string;
	}>(
		"SELECT channel, external_chat, bot_id, mode, created_at FROM channel_links WHERE account_id = $1 ORDER BY created_at, external_chat",
		[accountId],
	);
	const slack = await sql.query("SELECT 1 FROM slack_teams WHERE account_id = $1 LIMIT 1", [accountId]);
	const extras = await readDoc(sql, accountId, EXTRAS, noExtras);
	const handle = (await sql.query<{ handle: string }>("SELECT handle FROM handles WHERE account_id = $1", [accountId]))
		.rows[0]?.handle;
	const label = (row: { channel: string; external_chat: string; mode: string }) => {
		if (row.channel === "email") return row.external_chat;
		const title = extras[`${row.channel}:${row.external_chat}`]?.title;
		if (row.mode === "direct") {
			if (row.channel !== "slack") return "Direct messages";
			const several = links.rows.filter((other) => other.channel === "slack" && other.mode === "direct").length > 1;
			const workspace = title ?? (several ? row.external_chat.split(":")[0] : undefined);
			return workspace ? `Direct messages in ${workspace}` : "Direct messages";
		}
		if (row.channel === "slack") return title ? `#${title}` : `Channel ${row.external_chat.split(":")[1]}`;
		return title ?? `Group ${row.external_chat}`;
	};
	return {
		links: links.rows.map((row) => {
			const id = `${row.channel}:${row.external_chat}`;
			return {
				id,
				channel: row.channel,
				...(row.bot_id ? { botId: row.bot_id } : {}),
				externalId: row.external_chat,
				label: label(row),
				...(row.mode === "mentions" || row.mode === "listen" ? { mode: row.mode } : {}),
				...(extras[id]?.rules ? { rules: extras[id].rules } : {}),
				createdAt: Number(row.created_at),
			};
		}),
		slackInstalled: slack.rows.length > 0,
		...(handle && mailDomain ? { address: accountAddress(handle, mailDomain) } : {}),
		...(mailDomain ? {} : { emailOff: true as const }),
	};
}

export const linkCode = (sql: Sql, accountId: string, channel: Exclude<ChannelId, "email" | "api">) =>
	issueLinkCode(sql, { channel, accountId });

export async function linkSlackDms(sql: Sql, accountId: string, now = Date.now()): Promise<ProtocolChannelLink> {
	const { rows: teams } = await sql.query<{ team_id: string; owner_user_id: string | null }>(
		"SELECT team_id, owner_user_id FROM slack_teams WHERE account_id = $1 ORDER BY team_id",
		[accountId],
	);
	if (teams.length === 0) throw new BotError(400, "slack_not_installed", "Slack is not installed for this account");
	const chats = teams.flatMap((team) => (team.owner_user_id ? [`${team.team_id}:${team.owner_user_id}`] : []));
	const [externalChat] = chats;
	if (!externalChat) throw new BotError(400, "slack_reinstall", "Reinstall the Slack app to link your direct messages");
	for (const chat of chats) {
		const link = { channel: "slack", externalChat: chat, accountId, mode: "direct" } as const;
		if (!(await stillLinked(sql, link))) await setLink(sql, link, now);
	}
	await markOnboarding(sql, accountId, "chat-app");
	return {
		id: `slack:${externalChat}`,
		channel: "slack",
		externalId: externalChat,
		label: "Slack direct messages",
		createdAt: now,
	};
}

export async function updateChannelLink(
	sql: Sql,
	accountId: string,
	id: string,
	patch: { botId?: string | null; mode?: "mentions" | "listen"; rules?: string },
): Promise<ProtocolChannelLink | undefined> {
	const [channel, ...rest] = id.split(":");
	const externalChat = rest.join(":");
	if (patch.botId !== undefined)
		await sql.query(
			"UPDATE channel_links SET bot_id = $1, last_bot_id = NULL, last_routed_at = NULL WHERE channel = $2 AND external_chat = $3 AND account_id = $4",
			[patch.botId, channel, externalChat, accountId],
		);
	if (patch.mode)
		await sql.query(
			"UPDATE channel_links SET mode = $1 WHERE channel = $2 AND external_chat = $3 AND account_id = $4",
			[patch.mode, channel, externalChat, accountId],
		);
	if (patch.rules !== undefined)
		await updateDoc(sql, accountId, EXTRAS, noExtras, (extras) => {
			extras[id] = { ...extras[id], rules: patch.rules };
		});
	return (await channels(sql, accountId)).links.find((link) => link.id === id);
}

export async function moveChat(sql: Sql, channel: ChannelId, from: string, to: string): Promise<void> {
	await lockChat(sql, channel, to);
	const { rows } = await sql.query<{ account_id: string }>(
		`UPDATE channel_links SET external_chat = $3 WHERE channel = $1 AND external_chat = $2
		 AND NOT EXISTS (SELECT 1 FROM channel_links WHERE channel = $1 AND external_chat = $3) RETURNING account_id`,
		[channel, from, to],
	);
	const accountId = rows[0]?.account_id;
	if (!accountId) return;
	await sql.query(
		`UPDATE channel_replies SET link = jsonb_set(link, '{externalChat}', to_jsonb($3::text)), reply_to = NULL
		 WHERE account_id = $4 AND link ->> 'channel' = $1 AND link ->> 'externalChat' = $2`,
		[channel, from, to, accountId],
	);
	await updateDoc(sql, accountId, EXTRAS, noExtras, (extras) => {
		const kept = extras[`${channel}:${from}`];
		if (kept) extras[`${channel}:${to}`] = kept;
		delete extras[`${channel}:${from}`];
	});
}

export async function setChannelTitle(sql: Sql, accountId: string, id: string, title: string): Promise<void> {
	const line = title
		.replace(/(\p{RGI_Emoji_Tag_Sequence})|[\p{DI}--[\u200C-\u200F\p{VS}]]|(?<=\p{VS})\p{VS}/gv, "$1")
		.replace(/[\s\p{Cc}\p{Cs}]+/gu, " ")
		.trim();
	if (!/[^\s\u200C-\u200F\u2800]/.test(line)) return;
	await updateDoc(sql, accountId, EXTRAS, noExtras, (extras) => {
		extras[id] = { ...extras[id], title: [...line].slice(0, 200).join("").trimEnd() };
	});
}

export async function channelTitle(sql: Sql, accountId: string, id: string): Promise<string | undefined> {
	return (await readDoc(sql, accountId, EXTRAS, noExtras))[id]?.title;
}

export async function channelRules(sql: Sql, accountId: string, id: string): Promise<string | undefined> {
	return (await readDoc(sql, accountId, EXTRAS, noExtras))[id]?.rules;
}

export async function deleteChannelLink(sql: Sql, accountId: string, id: string): Promise<void> {
	const [channel, ...rest] = id.split(":");
	await unlink(sql, accountId, channel as ChannelId, rest.join(":"));
}
