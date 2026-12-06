// A long app result: the bot sees its start with a line saying where it was cut, and the whole result is kept for a day
// (bot_meta) so read_result can read on from there, from any process. Without this the bot got JSON that stopped
// mid-value with no sign it was cut, and the paging token or the rows it was asked about could be past the cut.
import { defineTool, type ToolRegistration } from "@knightcode/durable";
import type { Sql } from "@knightcode/bots-ports";
import { num, obj, opt, str } from "@knightcode/schema";

/** Characters of a result the bot sees at once, at the call and per read_result. */
export const RESULT_SHOWN = 40_000;
/** The most of one result that is kept. */
const KEPT_MAX = 2_000_000;
/** How long a kept result can be read. */
export const RESULT_KEEP_MS = 24 * 60 * 60_000;
/** Results kept per bot; the oldest goes first. */
const KEPT_PER_BOT = 5;
const PREFIX = "long_result:";

interface Kept {
	text: string;
	at: number;
	/** The full length, when the kept text is itself cut at KEPT_MAX. */
	length: number;
}

/** The line after a shown part: how much there is and how to read on. */
function nextLine(id: string, end: number, length: number): string {
	return `\n…(cut at character ${end} of ${length}. To read on, call read_result with id "${id}" and offset ${end}; load it with tool_search first.)`;
}

/**
 * `text` as the bot first sees it: whole when short; otherwise its first RESULT_SHOWN characters with a line saying how
 * to read on, and the whole kept under `id` for read_result.
 */
export async function shownResult(
	sql: Sql,
	accountId: string,
	botId: string,
	id: string,
	text: string,
	now = Date.now(),
): Promise<string> {
	if (text.length <= RESULT_SHOWN) return text;
	const kept: Kept = { text: text.slice(0, KEPT_MAX), at: now, length: text.length };
	await sql.query(
		"INSERT INTO bot_meta (account_id, bot_id, key, value) VALUES ($1, $2, $3, $4) ON CONFLICT (bot_id, key) DO UPDATE SET value = excluded.value",
		[accountId, botId, `${PREFIX}${id}`, JSON.stringify(kept)],
	);
	// Only the newest few, and none past their day.
	const { rows } = await sql.query<{ key: string; value: string }>(
		"SELECT key, value FROM bot_meta WHERE bot_id = $1 AND key LIKE $2",
		[botId, `${PREFIX}%`],
	);
	const ages = rows
		.map((row) => ({ key: row.key, at: (JSON.parse(row.value) as Kept).at }))
		.sort((a, b) => b.at - a.at);
	const stale = ages
		.filter((row, index) => index >= KEPT_PER_BOT || now - row.at > RESULT_KEEP_MS)
		.map((row) => row.key);
	for (const key of stale) await sql.query("DELETE FROM bot_meta WHERE bot_id = $1 AND key = $2", [botId, key]);
	return `${text.slice(0, RESULT_SHOWN)}${nextLine(id, RESULT_SHOWN, text.length)}`;
}

/** The part of a kept result from `offset`, as read_result answers; an error sentence when there is none. */
export async function readKeptResult(
	sql: Sql,
	botId: string,
	id: string,
	offset: number,
	now = Date.now(),
): Promise<{ text: string; isError?: boolean }> {
	const { rows } = await sql.query<{ value: string }>("SELECT value FROM bot_meta WHERE bot_id = $1 AND key = $2", [
		botId,
		`${PREFIX}${id}`,
	]);
	const kept = rows[0] ? (JSON.parse(rows[0].value) as Kept) : undefined;
	if (!kept || now - kept.at > RESULT_KEEP_MS)
		return { text: "That result is no longer kept. Call the tool again for a fresh one.", isError: true };
	const start = Math.max(0, Math.floor(offset));
	if (start >= kept.text.length)
		return {
			text:
				kept.length > kept.text.length
					? `Only the first ${kept.text.length} characters of this result were kept; ask the app for a narrower result (a filter or a page).`
					: `The result has ${kept.length} characters; offset ${start} is past its end.`,
			isError: true,
		};
	const end = Math.min(kept.text.length, start + RESULT_SHOWN);
	const part = kept.text.slice(start, end);
	if (end < kept.text.length) return { text: `${part}${nextLine(id, end, kept.length)}` };
	return {
		text:
			kept.length > kept.text.length
				? `${part}\n…(only the first ${kept.text.length} of ${kept.length} characters were kept; ask the app for a narrower result for the rest.)`
				: `${part}\n…(end of the result.)`,
	};
}

/** read_result: reads on in a long app result that was cut, by the id and offset its cut line gave. */
export function readResultTool(read: (id: string, offset: number) => Promise<{ text: string; isError?: boolean }>) {
	return defineTool({
		name: "read_result",
		description: "Read more of a long app result that was cut: the id and offset come from the line where it was cut.",
		deferred: true,
		parameters: obj({ id: str(), offset: opt(num()) }),
		execute: async ({ id, offset }) => {
			const result = await read(id.trim(), offset ?? RESULT_SHOWN);
			return { output: [{ type: "text" as const, text: result.text }], ...(result.isError ? { isError: true } : {}) };
		},
	}) as ToolRegistration;
}
