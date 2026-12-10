// Search across bots, groups and conversations: names match locally at once, messages and pages come from the API.
import type { SearchHit } from "@bots/protocol";
import { useMemo } from "react";
import { useBots, useStore } from "../client/store.ts";
import type { Route } from "../framework/routes.ts";
import { usePromise } from "../framework/hooks.ts";
import { delay } from "../framework/time.ts";

export interface Hit {
	key: string;
	title: string;
	snippet?: string;
	kind: SearchHit["kind"];
	/** Where the hit opens: a route, or a path for a place inside one (a chat at an entry). */
	route: Route | string;
}

/**
 * Hits for `query`: bots and groups first (instant), then messages, pages and skills; `searching` while the server has
 * not answered for this query yet, so an empty list does not read as "nothing matches".
 */
export function useSearch(query: string): { hits: Hit[]; searching: boolean } {
	const store = useStore();
	const { data } = useBots();
	const needle = query.trim().toLowerCase();
	// The server is asked once typing pauses; its last answer stays up while the next one is on its way.
	const remote = usePromise(
		async (signal) => {
			await delay(150, signal);
			return store.api.search({ q: needle }).then(
				(result) => result.hits,
				() => [] as SearchHit[],
			);
		},
		needle.length >= 2 ? [store, needle] : null,
	);
	const remoteHits = needle.length >= 2 ? remote.data : undefined;
	const searching = needle.length >= 2 && remote.loading;
	return useMemo(() => {
		const bots = (data?.bots ?? []).filter((b) => !b.archived && (!needle || b.name.toLowerCase().includes(needle)));
		const groups = (data?.groups ?? []).filter((g) => !needle || g.name.toLowerCase().includes(needle));
		const local: Hit[] = [
			...bots.map((b): Hit => ({
				key: `bot:${b.id}`,
				title: b.name,
				snippet: b.purpose,
				kind: "bot",
				route: { name: "bot", botId: b.id, pane: "closed" },
			})),
			...groups.map((g): Hit => ({
				key: `group:${g.id}`,
				title: g.name,
				kind: "group",
				route: { name: "group", groupId: g.id },
			})),
		];
		const seen = new Set(local.map((h) => h.key));
		const fromServer = (remoteHits ?? [])
			.map((hit) => toHit(hit))
			.filter((hit): hit is Hit => hit !== undefined && !seen.has(hit.key));
		return { hits: [...local, ...fromServer], searching };
	}, [data, needle, remoteHits, searching]);
}

function toHit(hit: SearchHit): Hit | undefined {
	switch (hit.kind) {
		case "bot":
			return {
				key: `bot:${hit.id}`,
				title: hit.title,
				snippet: hit.snippet,
				kind: "bot",
				route: { name: "bot", botId: hit.id, pane: "closed" },
			};
		case "group":
			return {
				key: `group:${hit.id}`,
				title: hit.title,
				kind: "group",
				route: { name: "group", groupId: hit.id },
			};
		case "message":
			return hit.botId
				? {
						key: `message:${hit.id}`,
						title: hit.title,
						snippet: hit.snippet,
						kind: "message",
						route: `/bots/${encodeURIComponent(hit.botId)}?entry=${encodeURIComponent(hit.id)}`,
					}
				: undefined;
		case "page":
			return { key: `page:${hit.id}`, title: hit.title, kind: "page", route: { name: "page", pageId: hit.id } };
		case "skill":
			return {
				key: `skill:${hit.id}`,
				title: hit.title,
				snippet: hit.snippet,
				kind: "skill",
				route: { name: "skills" },
			};
	}
}
