import { meta } from "@bots/core/bots";
import type { Sql } from "@bots/ports";

export const ALONGSIDE = "alongside_routine";

export async function laneBusy(sql: Sql, botId: string): Promise<boolean> {
	return (await meta(sql, botId, "status")) === "working" || Boolean(await meta(sql, botId, ALONGSIDE));
}

export async function alongsideRunning(sql: Sql, botId: string): Promise<boolean> {
	return Boolean(await meta(sql, botId, ALONGSIDE));
}
