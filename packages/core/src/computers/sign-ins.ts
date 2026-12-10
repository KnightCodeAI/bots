import type { Sql } from "@bots/ports";
import { meta, setMeta } from "../bots/bots.ts";

export type SignIn = { site: string; at: number; how: "login" | "owner" };

const KEY = "signed_in_sites";
const KEPT = 50;

export function siteHost(value: string): string | undefined {
	try {
		const host = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`).hostname.toLowerCase();
		return /^[a-z0-9.-]+\.[a-z0-9-]+$/.test(host) ? host.replace(/^www\./, "") : undefined;
	} catch {
		return undefined;
	}
}

export async function signedInSites(sql: Sql, botId: string): Promise<SignIn[]> {
	return (JSON.parse((await meta(sql, botId, KEY)) || "[]") as SignIn[]).sort((a, b) => b.at - a.at);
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
	const kept = (await signedInSites(sql, botId)).filter((one) => one.site !== site);
	await setMeta(sql, accountId, botId, KEY, JSON.stringify([{ site, at, how }, ...kept].slice(0, KEPT)));
}

export async function forgetSignIn(sql: Sql, accountId: string, botId: string, site: string): Promise<SignIn[]> {
	const kept = (await signedInSites(sql, botId)).filter((one) => one.site !== site);
	await setMeta(sql, accountId, botId, KEY, JSON.stringify(kept));
	return kept;
}
