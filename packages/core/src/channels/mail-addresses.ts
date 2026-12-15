import type { Sql } from "@heygofer/ports";

export const DEFAULT_MAIL_DOMAIN = "bots.knightcode.dev";

export const botPart = (name: string) =>
	name
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 30);

export const accountAddress = (handle: string, domain: string) => `${handle.toLowerCase()}@${domain}`;

export const taggedAddress = (handle: string, botName: string, domain: string) => {
	const tag = botPart(botName);
	return tag ? `${handle.toLowerCase()}+${tag}@${domain}` : undefined;
};

export const namedAddress = (name: string, address: string) => {
	const clean = name.replace(/[<>"\\\r\n,;]/g, "").trim();
	return clean ? `${clean} <${address}>` : address;
};

export async function botAddress(
	sql: Sql,
	domain: string,
	accountId: string,
	botId: string,
): Promise<string | undefined> {
	const handle = (await sql.query<{ handle: string }>("SELECT handle FROM handles WHERE account_id = $1", [accountId]))
		.rows[0]?.handle;
	const name = (await sql.query<{ name: string }>("SELECT name FROM bots WHERE id = $1", [botId])).rows[0]?.name;
	return handle && name ? taggedAddress(handle, name, domain) : undefined;
}

export async function mailOwner(sql: Sql, address: string): Promise<{ accountId: string; botId?: string } | undefined> {
	const [local] = address.trim().toLowerCase().split("@");
	const [handle, tag] = (local ?? "").split("+");
	if (!handle) return undefined;
	const { rows } = await sql.query<{ account_id: string }>("SELECT account_id FROM handles WHERE handle = $1", [
		handle,
	]);
	const accountId = rows[0]?.account_id;
	if (!accountId) return undefined;
	if (!tag) return { accountId };
	const bots = await sql.query<{ id: string; name: string }>(
		"SELECT id, name FROM bots WHERE account_id = $1 ORDER BY sort_order, created_at",
		[accountId],
	);
	const bot = bots.rows.find((row) => botPart(row.name) === tag);
	return bot ? { accountId, botId: bot.id } : { accountId };
}
