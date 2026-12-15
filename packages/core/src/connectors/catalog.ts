import type { CatalogEntry } from "@heygofer/protocol";
import APP_SKILLS from "./app-skills.json" with { type: "json" };
import curated from "./curated.json" with { type: "json" };
import { DEFAULT_PERMISSIONS } from "./permissions.ts";

export interface CuratedServer {
	id: string;
	name: string;
	maker: string;
	category: CatalogEntry["category"];
	icon: string;
	description: string;
	url: string;
	auth: CatalogEntry["auth"];
	usageNote?: string;
}

export const CURATED: CuratedServer[] = curated as CuratedServer[];

export const appSkills = (appId: string): CatalogEntry["skills"] =>
	(APP_SKILLS as Record<string, CatalogEntry["skills"]>)[appId] ?? [];

export const curatedEntries = (): CatalogEntry[] =>
	CURATED.map(({ url: _url, ...entry }) => ({ ...entry, skills: [], permissions: DEFAULT_PERMISSIONS }));

export type CatalogSource =
	| { kind: "curated"; entries: CatalogEntry[] }
	| { kind: "plugins"; entries: CatalogEntry[] }
	| { kind: "composio"; entries: CatalogEntry[] };

const ORDER: Record<CatalogSource["kind"], number> = { curated: 0, plugins: 1, composio: 2 };

export const appKey = (id: string) => id.toLowerCase().replace(/[^a-z0-9]/g, "");

export function mergeCatalog(sources: CatalogSource[]): CatalogEntry[] {
	const chosen = new Map<string, CatalogEntry>();
	for (const source of [...sources].sort((a, b) => ORDER[a.kind] - ORDER[b.kind]))
		for (const entry of source.entries) {
			const key = appKey(entry.id);
			if (chosen.has(key)) continue;
			const { id, name, maker, category, icon, description, auth, skills, usageNote, permissions, notice, connection } =
				entry;
			chosen.set(key, {
				id,
				name,
				maker,
				category,
				icon,
				description,
				auth,
				skills,
				permissions,
				...(usageNote === undefined ? {} : { usageNote: usageNote.slice(0, 500) }),
				...(notice === undefined ? {} : { notice }),
				...(connection === undefined ? {} : { connection }),
			});
		}
	return [...chosen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

const FEATURED = [
	"gmail",
	"googlecalendar",
	"googledrive",
	"slack",
	"github",
	"notion",
	"linear",
	"googlesheets",
	"googledocs",
	"outlook",
	"atlassian",
	"stripe",
	"figma",
	"hubspot",
	"airtable",
	"asana",
];

export function featuredFirst(entries: CatalogEntry[]): CatalogEntry[] {
	const rank = (entry: CatalogEntry) => {
		const at = FEATURED.indexOf(appKey(entry.id));
		return at < 0 ? FEATURED.length : at;
	};
	return entries
		.map((entry, index) => ({ entry, index }))
		.sort((a, b) => rank(a.entry) - rank(b.entry) || a.index - b.index)
		.map((item) => item.entry);
}

export function sourceOf(sources: CatalogSource[], appId: string): CatalogSource["kind"] | undefined {
	const key = appKey(appId);
	return [...sources]
		.sort((a, b) => ORDER[a.kind] - ORDER[b.kind])
		.find((source) => source.entries.some((entry) => appKey(entry.id) === key))?.kind;
}
