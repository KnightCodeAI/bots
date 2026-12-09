import type { Sql } from "@bots/ports";

export type MeteredKind = "computer" | "composio" | "bank";

export const COST_TABLE = { dated: "2026-11-02", computer: 2, composio: 1, bank: 50 } as const;

export const unitCost = (kind: MeteredKind): number => COST_TABLE[kind];

export interface Reservation {
	id: string;
	kind: MeteredKind;
	units: number;
	cents: number;
	createdAt: number;
}

export interface Balance {
	credits: number;
	reserved: number;
	spent: number;
	limit: number | null;
}

export interface JournalEntry {
	key: string;
	kind: "reserve" | "settle" | "grant" | "refund" | "limit";
	cents: number;
	ref: string;
}

export async function balance(sql: Sql, accountId: string): Promise<Balance> {
	const current = await state(sql, accountId);
	return {
		credits: current.credits,
		reserved: await reservedCents(sql),
		spent: current.spent,
		limit: current.spend_limit,
	};
}

export async function reserve(
	sql: Sql,
	accountId: string,
	kind: MeteredKind,
	units: number,
): Promise<Reservation | "insufficient"> {
	if (!Number.isInteger(units) || units < 1) throw new Error("units must be a positive whole number");
	const cents = unitCost(kind) * units;
	const current = await state(sql, accountId);
	const held = await reservedCents(sql);
	if (current.credits - held < cents) return "insufficient";
	if (current.spend_limit !== null && current.spent + held + cents > current.spend_limit) return "insufficient";
	const reservation: Reservation = { id: `res_${crypto.randomUUID()}`, kind, units, cents, createdAt: Date.now() };
	await sql.query(
		"INSERT INTO reservations (id, account_id, kind, units, cents, state, created_at) VALUES ($1, $2, $3, $4, $5, 'open', $6)",
		[reservation.id, accountId, kind, units, cents, reservation.createdAt],
	);
	await journal(sql, accountId, { key: `reserve:${reservation.id}`, kind: "reserve", cents, ref: reservation.id });
	return reservation;
}

export async function settle(sql: Sql, accountId: string, reservationId: string, usedUnits: number): Promise<void> {
	await state(sql, accountId);
	const { rows } = await sql.query<{ kind: MeteredKind; cents: number; state: string }>(
		"SELECT kind, cents, state FROM reservations WHERE id = $1 FOR UPDATE",
		[reservationId],
	);
	const reservation = rows[0];
	if (!reservation || reservation.state !== "open") return;
	const used = Math.min(reservation.cents, Math.max(0, Math.ceil(usedUnits)) * unitCost(reservation.kind));
	await sql.query("UPDATE reservations SET state = 'settled', used = $1 WHERE id = $2", [used, reservationId]);
	await sql.query("UPDATE balances SET credits = credits - $1, spent = spent + $1 WHERE account_id = $2", [
		used,
		accountId,
	]);
	await journal(sql, accountId, { key: `settle:${reservationId}`, kind: "settle", cents: used, ref: reservationId });
}

export async function grantCredits(sql: Sql, accountId: string, cents: number, key: string): Promise<boolean> {
	if (!Number.isInteger(cents) || cents <= 0) throw new Error("a grant is a positive number of cents");
	await state(sql, accountId);
	const inserted = await sql.query(
		"INSERT INTO credit_grants (account_id, key, cents, at) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING",
		[accountId, key, cents, Date.now()],
	);
	if (inserted.rowCount === 0) return false;
	await sql.query("UPDATE balances SET credits = credits + $1 WHERE account_id = $2", [cents, accountId]);
	await journal(sql, accountId, { key: `grant:${key}`, kind: "grant", cents, ref: key });
	return true;
}

export async function revokeCredits(sql: Sql, accountId: string, cents: number, key: string): Promise<void> {
	if (!Number.isInteger(cents) || cents <= 0) throw new Error("a refund is a positive number of cents");
	await state(sql, accountId);
	const inserted = await sql.query(
		"INSERT INTO credit_grants (account_id, key, cents, at) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING",
		[accountId, key, -cents, Date.now()],
	);
	if (inserted.rowCount === 0) return;
	await sql.query("UPDATE balances SET credits = credits - $1 WHERE account_id = $2", [cents, accountId]);
	await journal(sql, accountId, { key: `refund:${key}`, kind: "refund", cents, ref: key });
}

export async function setSpendingLimit(sql: Sql, accountId: string, cents: number | null): Promise<void> {
	if (cents !== null && (!Number.isInteger(cents) || cents < 0)) throw new Error("a limit is zero or more cents");
	await state(sql, accountId);
	await sql.query("UPDATE balances SET spend_limit = $1 WHERE account_id = $2", [cents, accountId]);
	await journal(sql, accountId, { key: `limit:${crypto.randomUUID()}`, kind: "limit", cents: cents ?? -1, ref: "" });
}

const month = (at = Date.now()) => new Date(at).toISOString().slice(0, 7);

type State = { credits: number; spent: number; month: string; spend_limit: number | null };

async function state(sql: Sql, accountId: string): Promise<State> {
	await sql.query("INSERT INTO balances (account_id, month) VALUES ($1, $2) ON CONFLICT DO NOTHING", [
		accountId,
		month(),
	]);
	const { rows } = await sql.query<State>(
		"SELECT credits, spent, month, spend_limit FROM balances WHERE account_id = $1 FOR UPDATE",
		[accountId],
	);
	const current = rows[0]!;
	if (current.month === month()) return current;
	await sql.query("UPDATE balances SET spent = 0, month = $1 WHERE account_id = $2", [month(), accountId]);
	return { ...current, spent: 0, month: month() };
}

async function reservedCents(sql: Sql): Promise<number> {
	const { rows } = await sql.query<{ total: string | null }>(
		"SELECT SUM(cents) AS total FROM reservations WHERE state = 'open'",
	);
	return Number(rows[0]?.total ?? 0);
}

async function journal(sql: Sql, accountId: string, entry: JournalEntry): Promise<void> {
	await sql.query(
		"INSERT INTO billing_journal (account_id, entry_key, kind, cents, ref, created_at) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING",
		[accountId, entry.key, entry.kind, entry.cents, entry.ref, Date.now()],
	);
}
