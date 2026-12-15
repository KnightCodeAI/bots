import type { Sql } from "@heygofer/ports";
import { meta, setMeta } from "../bots/bots.ts";

export type RunVerdict = { quiet: true } | { failed: string };

export const FAIL_REASON_MAX = 300;

const keyOf = (requestId: string) => `routine_verdict:${requestId}`;

export async function runVerdict(sql: Sql, botId: string, requestId: string): Promise<RunVerdict | undefined> {
	const saved = await meta(sql, botId, keyOf(requestId));
	return saved ? (JSON.parse(saved) as RunVerdict) : undefined;
}

export async function setRunVerdict(
	sql: Sql,
	accountId: string,
	botId: string,
	requestId: string,
	verdict: RunVerdict,
): Promise<RunVerdict> {
	const current = await runVerdict(sql, botId, requestId);
	const kept =
		current && "failed" in current && "quiet" in verdict
			? current
			: "failed" in verdict
				? { failed: verdict.failed.replace(/\s+/g, " ").trim().slice(0, FAIL_REASON_MAX) }
				: verdict;
	await setMeta(sql, accountId, botId, keyOf(requestId), JSON.stringify(kept));
	return kept;
}

export async function takeRunVerdict(sql: Sql, botId: string, requestId: string): Promise<RunVerdict | undefined> {
	const verdict = await runVerdict(sql, botId, requestId);
	await sql.query("DELETE FROM bot_meta WHERE bot_id = $1 AND key = $2", [botId, keyOf(requestId)]);
	return verdict;
}
