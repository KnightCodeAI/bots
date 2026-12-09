import type { Payments, SpendLimit } from "@bots/protocol";
import type { Sql } from "@bots/ports";
import { base64url, fromBase64url } from "../auth/util.ts";
import { readDoc, writeDoc } from "../account/docs.ts";
import { billingState } from "../billing/billing.ts";
import { paymentsAvailable, type Purchase } from "./link.ts";

type LimitCheck = { ok: true } | { ok: false; reason: string };

export async function setLimit(
	sql: Sql,
	accountId: string,
	botId: string,
	limit: { perPurchase: number; perMonth: number },
): Promise<void> {
	await sql.query(
		`INSERT INTO spend_limits (account_id, bot_id, per_purchase, per_month) VALUES ($1, $2, $3, $4)
		 ON CONFLICT (bot_id) DO UPDATE SET per_purchase = excluded.per_purchase, per_month = excluded.per_month`,
		[accountId, botId, Math.max(0, Math.round(limit.perPurchase)), Math.max(0, Math.round(limit.perMonth))],
	);
}

export async function checkLimits(sql: Sql, botId: string, amount: number, now = Date.now()): Promise<LimitCheck> {
	const { rows } = await sql.query<{ per_purchase: number; per_month: number }>(
		"SELECT per_purchase, per_month FROM spend_limits WHERE bot_id = $1",
		[botId],
	);
	const limit = rows[0];
	if (!limit)
		return { ok: false, reason: "This bot has no spending limits yet; the owner sets them in Settings, Payments." };
	if (amount > limit.per_purchase)
		return { ok: false, reason: `Above this bot's limit of ${limit.per_purchase / 100} per purchase.` };
	const { rows: spent } = await sql.query<{ total: string | null }>(
		"SELECT SUM(amount) AS total FROM purchases WHERE bot_id = $1 AND at >= $2",
		[botId, monthStart(now)],
	);
	if (Number(spent[0]?.total ?? 0) + amount > limit.per_month)
		return { ok: false, reason: `Above this bot's monthly limit of ${limit.per_month / 100}.` };
	return { ok: true };
}

export async function spendCommit(
	sql: Sql,
	accountId: string,
	botId: string,
	purchase: Purchase,
	approvalId: string,
): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
	await sql.query("SELECT 1 FROM spend_limits WHERE bot_id = $1 FOR UPDATE", [botId]);
	const limits = await checkLimits(sql, botId, purchase.amount);
	if (!limits.ok) return limits;
	const id = `buy_${crypto.randomUUID()}`;
	await sql.query(
		"INSERT INTO purchases (id, account_id, bot_id, merchant, amount, currency, item, approval_id, at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
		[
			id,
			accountId,
			botId,
			purchase.merchant,
			purchase.amount,
			purchase.currency,
			purchase.item,
			approvalId,
			Date.now(),
		],
	);
	return { ok: true, id };
}

export async function purchaseIssued(sql: Sql, id: string, credentialId: string): Promise<void> {
	await sql.query("UPDATE purchases SET credential_id = $1 WHERE id = $2", [credentialId, id]);
}

export async function approvedPurchase(
	sql: Sql,
	botId: string,
	approvalId: string,
): Promise<{ purchase: Purchase; credentialId: string } | undefined> {
	const { rows } = await sql.query<Purchase & { credential_id: string }>(
		"SELECT merchant, amount, currency, item, credential_id FROM purchases WHERE bot_id = $1 AND approval_id = $2 AND credential_id IS NOT NULL",
		[botId, approvalId],
	);
	const row = rows[0];
	if (!row) return undefined;
	return {
		purchase: { merchant: row.merchant, amount: row.amount, currency: row.currency, item: row.item },
		credentialId: row.credential_id,
	};
}

export async function purchaseCancel(sql: Sql, id: string): Promise<void> {
	await sql.query("DELETE FROM purchases WHERE id = $1", [id]);
}

export async function paymentsView(sql: Sql, accountId: string, countries: string | undefined): Promise<Payments> {
	const { rows } = await sql.query<{ bot_id: string; per_purchase: number; per_month: number }>(
		"SELECT bot_id, per_purchase, per_month FROM spend_limits ORDER BY bot_id",
	);
	return {
		available: paymentsAvailable(countries, (await billingState(sql, accountId)).country),
		linked: (await walletCustomer(sql, accountId)) !== undefined,
		limits: rows.map((row) => ({
			botId: row.bot_id,
			perPurchase: row.per_purchase / 100,
			perMonth: row.per_month / 100,
		})),
	};
}

export async function setSpendLimits(sql: Sql, accountId: string, limits: readonly SpendLimit[]): Promise<void> {
	await sql.query("DELETE FROM spend_limits");
	for (const limit of limits)
		await setLimit(sql, accountId, limit.botId, {
			perPurchase: limit.perPurchase * 100,
			perMonth: limit.perMonth * 100,
		});
}

export async function walletCustomer(sql: Sql, accountId: string): Promise<string | undefined> {
	return (await readDoc<{ customerId: string } | null>(sql, accountId, "wallet", () => null))?.customerId;
}

export async function setWallet(sql: Sql, accountId: string, customerId: string): Promise<void> {
	await writeDoc(sql, accountId, "wallet", { customerId });
}

export const spendChallenge = (digest: string) => base64url(new TextEncoder().encode(digest));

export function challengeMatches(assertion: unknown, digest: string): string | undefined {
	const given = assertion as { id?: unknown; response?: { clientDataJSON?: unknown } } | undefined;
	if (typeof given?.id !== "string" || typeof given.response?.clientDataJSON !== "string") return undefined;
	try {
		const data = JSON.parse(new TextDecoder().decode(fromBase64url(given.response.clientDataJSON))) as {
			challenge?: string;
		};
		return data.challenge === spendChallenge(digest) ? given.id : undefined;
	} catch {
		return undefined;
	}
}

const monthStart = (now: number) => {
	const date = new Date(now);
	return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
};
