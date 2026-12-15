import type { Sql } from "@heygofer/ports";
import { meta, setMeta } from "../bots/bots.ts";

export type SignIn = { site: string; at: number; how: "login" | "owner" | "typed" };

const KEY = "signed_in_sites";
const KEPT = 50;

const lockSignIns = (sql: Sql, botId: string) =>
	sql.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`${KEY}:${botId}`]);

export function siteHost(value: string): string | undefined {
	try {
		const host = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`).hostname.toLowerCase();
		return /^[a-z0-9.-]+\.[a-z0-9-]+$/.test(host) ? host.replace(/^www\./, "") : undefined;
	} catch {
		return undefined;
	}
}

export async function signedInSites(sql: Sql, botId: string): Promise<SignIn[]> {
	try {
		const parsed: unknown = JSON.parse((await meta(sql, botId, KEY)) || "[]");
		return (Array.isArray(parsed) ? (parsed as SignIn[]) : [])
			.filter((one) => typeof one?.site === "string" && typeof one.at === "number")
			.sort((a, b) => b.at - a.at);
	} catch {
		return [];
	}
}

export async function noteSignIn(
	sql: Sql,
	accountId: string,
	botId: string,
	where: string,
	how: SignIn["how"],
	at = Date.now(),
): Promise<void> {
	const site = siteHost(where);
	if (!site) return;
	await lockSignIns(sql, botId);
	const kept = (await signedInSites(sql, botId)).filter((one) => one.site !== site);
	await setMeta(sql, accountId, botId, KEY, JSON.stringify([{ site, at, how }, ...kept].slice(0, KEPT)));
}

export async function forgetSignIn(sql: Sql, accountId: string, botId: string, site: string): Promise<SignIn[]> {
	await lockSignIns(sql, botId);
	const kept = (await signedInSites(sql, botId)).filter((one) => one.site !== site);
	await setMeta(sql, accountId, botId, KEY, JSON.stringify(kept));
	return kept;
}
