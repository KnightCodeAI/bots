import type pg from "pg";
import { publish, topics } from "./fanout.ts";
import { inAccount } from "./scope.ts";

export interface StoredFrame {
	version: number;
	kind: "view" | "ops";
	frame: string;
}

export const FRAME_WINDOW = 500;

type FrameRow = { version: string; kind: "view" | "ops"; frame: string };
const toFrame = (row: FrameRow): StoredFrame => ({ version: Number(row.version), kind: row.kind, frame: row.frame });

export async function latestFrameVersion(pool: pg.Pool, accountId: string, botId: string): Promise<number> {
	const { rows } = await inAccount(pool, accountId, (db) =>
		db.query<{ version: string | null }>("SELECT max(version) AS version FROM bot_frames WHERE bot_id = $1", [botId]),
	);
	return Number(rows[0]?.version ?? 0);
}

export async function appendFrame(pool: pg.Pool, accountId: string, botId: string, frame: StoredFrame): Promise<void> {
	await inAccount(pool, accountId, async (db) => {
		await db.query("INSERT INTO bot_frames (account_id, bot_id, version, kind, frame) VALUES ($1, $2, $3, $4, $5)", [
			accountId,
			botId,
			frame.version,
			frame.kind,
			frame.frame,
		]);
		await db.query("DELETE FROM bot_frames WHERE bot_id = $1 AND version <= $2", [botId, frame.version - FRAME_WINDOW]);
		await publish(db, { topic: topics.bot(botId), detail: String(frame.version) });
	});
}

export async function framesSince(
	pool: pg.Pool,
	accountId: string,
	botId: string,
	since: number | undefined,
): Promise<StoredFrame[]> {
	return inAccount(pool, accountId, async (db) => {
		if (since !== undefined) {
			const { rows } = await db.query<FrameRow>(
				"SELECT version, kind, frame FROM bot_frames WHERE bot_id = $1 AND version > $2 ORDER BY version",
				[botId, since],
			);
			const frames = rows.map(toFrame);
			if (frames.every((frame, index) => frame.version === since + 1 + index)) return frames;
		}
		const { rows } = await db.query<FrameRow>(
			`SELECT version, kind, frame FROM bot_frames WHERE bot_id = $1
			 AND version >= (SELECT max(version) FROM bot_frames WHERE bot_id = $1 AND kind = 'view') ORDER BY version`,
			[botId],
		);
		return rows.map(toFrame);
	});
}
