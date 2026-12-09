import type { Run } from "@bots/protocol";
import type { Sql } from "@bots/ports";
import { hostEntry } from "../threads/host-entries.ts";
import { titleFor } from "./run-script.ts";

export type RunState = "starting" | "running" | "opened" | "no_changes" | "failed" | "stopped";

export interface CodingRun {
	id: string;
	botId: string;
	cardId: string;
	repo: string;
	base: string;
	branch: string;
	task: string;
	provider: string;
	title?: string;
	leaseId?: string;
	state: RunState;
	startedAt: number;
}

export const RUN_LIMIT_MS = 2 * 60 * 60_000;
export const LIVE: RunState[] = ["starting", "running"];

export function parseRepo(raw: string): string | undefined {
	const repo = raw
		.trim()
		.replace(/^https:\/\/github\.com\//i, "")
		.replace(/\.git$/i, "")
		.replace(/\/+$/, "");
	return /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(repo) && !repo.split("/")[1]!.startsWith(".")
		? repo
		: undefined;
}

export const codingPrMarker = (botId: string) => `<!-- knightcode-bot: ${botId} -->`;

export const markedBot = (body: string) => /<!-- knightcode-bot: ([\w-]{1,80}) -->/.exec(body)?.[1];

export async function codingRun(sql: Sql, id: string): Promise<CodingRun | undefined> {
	const { rows } = await sql.query<Row>("SELECT * FROM coding_runs WHERE id = $1", [id]);
	return rows[0] && toRun(rows[0]);
}

export async function botCodingRuns(sql: Sql, botId: string): Promise<CodingRun[]> {
	const { rows } = await sql.query<Row>(
		"SELECT * FROM coding_runs WHERE bot_id = $1 ORDER BY started_at DESC LIMIT 200",
		[botId],
	);
	return rows.map(toRun);
}

export async function liveCodingRuns(sql: Sql, botId: string): Promise<CodingRun[]> {
	const { rows } = await sql.query<Row>(
		"SELECT * FROM coding_runs WHERE bot_id = $1 AND state IN ('starting', 'running') ORDER BY started_at",
		[botId],
	);
	return rows.map(toRun);
}

export async function insertCodingRun(sql: Sql, accountId: string, run: CodingRun): Promise<void> {
	await sql.query(
		"INSERT INTO coding_runs (id, account_id, bot_id, card_id, repo, base, branch, task, provider, title, lease_id, state, started_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)",
		[
			run.id,
			accountId,
			run.botId,
			run.cardId,
			run.repo,
			run.base,
			run.branch,
			run.task,
			run.provider,
			run.title ?? null,
			run.leaseId ?? null,
			run.state,
			run.startedAt,
		],
	);
}

export async function moveCodingRun(sql: Sql, id: string, state: RunState): Promise<CodingRun | undefined> {
	const { rows } = await sql.query<Row>(
		"UPDATE coding_runs SET state = $1 WHERE id = $2 AND state IN ('starting', 'running') RETURNING *",
		[state, id],
	);
	return rows[0] && toRun(rows[0]);
}

export async function setRunLease(sql: Sql, id: string, leaseId: string | null): Promise<void> {
	await sql.query("UPDATE coding_runs SET lease_id = $1 WHERE id = $2", [leaseId, id]);
}

export async function codingClientRuns(sql: Sql, botId: string): Promise<Run[]> {
	const status: Record<RunState, Run["status"]> = {
		starting: "running",
		running: "running",
		opened: "succeeded",
		no_changes: "succeeded",
		failed: "failed",
		stopped: "stopped",
	};
	const runs: Run[] = [];
	for (const run of await botCodingRuns(sql, botId)) {
		const entry = await hostEntry(sql, botId, run.cardId);
		const finishedAt = entry?.kind === "card" && entry.card.type === "coding" ? entry.card.finishedAt : undefined;
		runs.push({
			id: run.id,
			botId,
			title: `Coding task in ${run.repo}: ${titleFor(run.title ?? run.task)}`,
			startedBy: "bot",
			status: status[run.state],
			startedAt: run.startedAt,
			...(finishedAt ? { endedAt: finishedAt } : {}),
		});
	}
	return runs;
}

type Row = {
	id: string;
	bot_id: string;
	card_id: string;
	repo: string;
	base: string;
	branch: string;
	task: string;
	provider: string;
	title: string | null;
	lease_id: string | null;
	state: RunState;
	started_at: string;
};

const toRun = (row: Row): CodingRun => ({
	id: row.id,
	botId: row.bot_id,
	cardId: row.card_id,
	repo: row.repo,
	base: row.base,
	branch: row.branch,
	task: row.task,
	provider: row.provider,
	...(row.title ? { title: row.title } : {}),
	...(row.lease_id ? { leaseId: row.lease_id } : {}),
	state: row.state,
	startedAt: Number(row.started_at),
});
