import type { Finance } from "@bots/protocol";
import type { Database } from "@bots/ports";
import { accountAllows, billingState, reserveFor } from "../billing/billing.ts";
import { settle } from "../billing/balance.ts";
import { Inbox } from "../inbox/inbox.ts";
import { open, seal } from "../vault/envelope.ts";
import { accountDataKey } from "../vault/keys.ts";

export const PLAID_COUNTRIES = [
	"US",
	"CA",
	"GB",
	"AT",
	"BE",
	"BG",
	"HR",
	"CY",
	"CZ",
	"DK",
	"EE",
	"FI",
	"FR",
	"DE",
	"GR",
	"HU",
	"IE",
	"IT",
	"LV",
	"LT",
	"LU",
	"MT",
	"NL",
	"PL",
	"PT",
	"RO",
	"SK",
	"SI",
	"ES",
	"SE",
];

/** Plaid covers the US, Canada, the UK and the EU; Finance is hidden elsewhere. */
export const financeAvailable = (country: string | undefined) =>
	!!country && PLAID_COUNTRIES.includes(country.toUpperCase());

export interface BankAccount {
	id: string;
	name: string;
	mask: string;
	type: string;
	balance: number;
	currency: string;
}

export interface BankData {
	linkToken(accountId: string, country: string): Promise<string>;
	exchange(publicToken: string): Promise<{ accessToken: string; itemId: string }>;
	removeItem(accessToken: string): Promise<void>;
	accounts(accessToken: string): Promise<BankAccount[]>;
}

export const BANK_FEE_PERIOD_MS = 30 * 24 * 3600_000;
export const BANK_GRACE_MS = 7 * 24 * 3600_000;

export interface FinanceConfig {
	database: Database;
	kek: CryptoKey;
	bank: BankData;
}

export async function linkBank(
	config: FinanceConfig,
	accountId: string,
	publicToken: string,
): Promise<{ accounts: BankAccount[]; renewsAt: number } | "insufficient"> {
	const { database, bank } = config;
	if (!(await database.account(accountId, (sql) => accountAllows(sql, accountId, "bank")))) return "insufficient";
	const { accessToken, itemId } = await bank.exchange(publicToken);
	const accounts = await bank.accounts(accessToken);
	const units = Math.max(1, accounts.length);
	const renewsAt = Date.now() + BANK_FEE_PERIOD_MS;
	const linked = await database.account(accountId, async (sql) => {
		const reservation = await reserveFor(sql, accountId, "bank", units);
		if (reservation === "insufficient") return false;
		const sealed = await seal(
			await accountDataKey(sql, config.kek, accountId),
			new TextEncoder().encode(accessToken),
			aad(itemId),
		);
		await sql.query(
			`INSERT INTO bank_links (item_id, account_id, sealed_token, accounts, renews_at, unpaid_since) VALUES ($1, $2, $3, $4, $5, NULL)
			 ON CONFLICT (item_id) DO UPDATE SET sealed_token = excluded.sealed_token, accounts = excluded.accounts, renews_at = excluded.renews_at, unpaid_since = NULL`,
			[itemId, accountId, sealed, units, renewsAt],
		);
		await settle(sql, accountId, reservation.id, units);
		return true;
	});
	if (!linked) {
		await bank.removeItem(accessToken);
		return "insufficient";
	}
	return { accounts, renewsAt };
}

export async function renewBankLinks(
	config: FinanceConfig,
	accountId: string,
	now = Date.now(),
): Promise<number | undefined> {
	const { database } = config;
	const due = await database.account(
		accountId,
		async (sql) =>
			(
				await sql.query<{ item_id: string; accounts: number; renews_at: string; unpaid_since: string | null }>(
					"SELECT item_id, accounts, renews_at, unpaid_since FROM bank_links WHERE renews_at <= $1",
					[now],
				)
			).rows,
	);
	for (const link of due) {
		const outcome = await database.account(accountId, async (sql) => {
			const reservation = await reserveFor(sql, accountId, "bank", link.accounts);
			if (reservation !== "insufficient") {
				await settle(sql, accountId, reservation.id, link.accounts);
				await sql.query("UPDATE bank_links SET renews_at = $1, unpaid_since = NULL WHERE item_id = $2", [
					Number(link.renews_at) + BANK_FEE_PERIOD_MS,
					link.item_id,
				]);
				return "paid" as const;
			}
			if (link.unpaid_since === null) {
				await sql.query("UPDATE bank_links SET unpaid_since = $1 WHERE item_id = $2", [now, link.item_id]);
				await new Inbox(sql, accountId).add({
					kind: "review",
					botId: "account",
					title: "A bank link's monthly fee could not be paid",
					detail: "Top up within 7 days or the link is removed.",
				});
				return "unpaid" as const;
			}
			return now - Number(link.unpaid_since) < BANK_GRACE_MS ? ("unpaid" as const) : ("remove" as const);
		});
		if (outcome !== "remove") continue;
		await removeLink(config, accountId, link.item_id);
		await database.account(accountId, (sql) =>
			new Inbox(sql, accountId).add({
				kind: "review",
				botId: "account",
				title: "A bank link was removed",
				detail: "Its monthly fee went unpaid for 7 days. Link it again any time.",
			}),
		);
	}
	return nextBankDue(database, accountId);
}

export async function nextBankDue(database: Database, accountId: string): Promise<number | undefined> {
	const { rows } = await database.account(accountId, (sql) =>
		sql.query<{ due: string | null }>(
			"SELECT MIN(CASE WHEN unpaid_since IS NULL THEN renews_at ELSE LEAST(renews_at, unpaid_since + $1) END) AS due FROM bank_links",
			[BANK_GRACE_MS],
		),
	);
	return rows[0]?.due === null || rows[0]?.due === undefined ? undefined : Number(rows[0].due);
}

export async function bankAccounts(config: FinanceConfig, accountId: string): Promise<BankAccount[]> {
	const accounts: BankAccount[] = [];
	for (const link of await links(config, accountId)) accounts.push(...(await config.bank.accounts(link.accessToken)));
	return accounts;
}

export async function financeView(config: FinanceConfig | undefined, accountId: string): Promise<Finance> {
	const country = await config?.database.account(
		accountId,
		async (sql) => (await billingState(sql, accountId)).country,
	);
	const available = config !== undefined && financeAvailable(country);
	const types: Record<string, Finance["accounts"][number]["type"]> = {
		depository: "bank",
		credit: "card",
		loan: "loan",
		investment: "brokerage",
		brokerage: "brokerage",
	};
	const accounts = available ? await bankAccounts(config, accountId).catch(() => []) : [];
	return {
		available,
		accounts: accounts.map((account) => ({
			id: account.id,
			name: account.name,
			type: types[account.type] ?? "bank",
			mask: account.mask,
			balance: account.balance,
			currency: account.currency,
		})),
	};
}

export async function unlinkBank(config: FinanceConfig, accountId: string, bankAccountId: string): Promise<void> {
	for (const link of await links(config, accountId)) {
		const accounts = await config.bank.accounts(link.accessToken).catch(() => []);
		if (accounts.some((account) => account.id === bankAccountId))
			await removeLink(config, accountId, link.itemId, link.accessToken);
	}
}

export async function revokeBanks(config: FinanceConfig, accountId: string): Promise<number> {
	let removed = 0;
	for (const link of await links(config, accountId)) {
		await removeLink(config, accountId, link.itemId, link.accessToken);
		removed++;
	}
	return removed;
}

async function links(config: FinanceConfig, accountId: string): Promise<{ itemId: string; accessToken: string }[]> {
	return config.database.account(accountId, async (sql) => {
		const { rows } = await sql.query<{ item_id: string; sealed_token: string }>(
			"SELECT item_id, sealed_token FROM bank_links ORDER BY item_id",
		);
		const key = await accountDataKey(sql, config.kek, accountId);
		const opened = [];
		for (const row of rows)
			opened.push({
				itemId: row.item_id,
				accessToken: new TextDecoder().decode(await open(key, row.sealed_token, aad(row.item_id))),
			});
		return opened;
	});
}

async function removeLink(
	config: FinanceConfig,
	accountId: string,
	itemId: string,
	accessToken?: string,
): Promise<void> {
	const token = accessToken ?? (await links(config, accountId)).find((link) => link.itemId === itemId)?.accessToken;
	if (token) await config.bank.removeItem(token);
	await config.database.account(accountId, (sql) => sql.query("DELETE FROM bank_links WHERE item_id = $1", [itemId]));
}

const aad = (itemId: string) => `bank:${itemId}`;
