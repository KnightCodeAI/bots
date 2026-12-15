import { meta } from "@heygofer/core/bots";
import type { Sql } from "@heygofer/ports";

export const ALONGSIDE = "alongside_routine";

export async function laneBusy(sql: Sql, botId: string): Promise<boolean> {
	return (await meta(sql, botId, "status")) === "working" || Boolean(await meta(sql, botId, ALONGSIDE));
}

export async function alongsideRunning(sql: Sql, botId: string): Promise<boolean> {
	return Boolean(await meta(sql, botId, ALONGSIDE));
}
