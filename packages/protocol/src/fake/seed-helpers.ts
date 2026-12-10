// Small builders the fake seed's records are written with: times before the fake epoch, a bot, a message, an app.
import type { Bot, CatalogEntry, Entry } from "../entities.ts";
import { FAKE_EPOCH } from "./stream.ts";

export const minutes = (n: number) => FAKE_EPOCH - n * 60_000;

export const hours = (n: number) => minutes(n * 60);

export const days = (n: number) => hours(n * 24);

/** Model ids used by fixtures. They are deliberately not in any provider's catalog. */
export const FAKE_MODEL = { provider: "fake", modelId: "fake-model", thinking: "medium" };

export function bot(fields: Pick<Bot, "id" | "name" | "purpose" | "instructions" | "avatar"> & Partial<Bot>): Bot {
	return {
		instructionsVersion: 1,
		model: FAKE_MODEL,
		approvals: "default",
		computerAccess: true,
		notify: "input",
		preparation: false,
		showTools: false,
		appIds: [],
		status: "idle",
		pinned: false,
		archived: false,
		unread: 0,
		needsYou: false,
		lastActivityAt: minutes(30),
		createdAt: days(12),
		...fields,
	};
}

export function message(
	id: string,
	role: "user" | "assistant",
	text: string,
	at: number,
	extra: Partial<Extract<Entry, { kind: "message" }>> = {},
): Entry {
	return { kind: "message", id, role, text, createdAt: at, ...extra };
}

const permissions = { reads: "auto", writes: "approval", tools: {} } as const;

export function app(
	id: string,
	name: string,
	maker: string,
	category: CatalogEntry["category"],
	description: string,
	extra: Partial<CatalogEntry> = {},
): CatalogEntry {
	return {
		id,
		name,
		maker,
		category,
		icon: id,
		description,
		auth: "oauth",
		skills: [],
		permissions: { ...permissions, tools: {} },
		...extra,
	};
}
