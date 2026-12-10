import { useEffect, useLayoutEffect, useRef } from "react";
import { viewParam } from "./routes.ts";

type Listener = (text: string) => void;

let shared: string | undefined;
let draft: { botId: string; text: string } | undefined;
const listeners = new Set<Listener>();

export function sharedText(params: URLSearchParams): string | undefined {
	const [title, text, url] = ["title", "text", "url"].map((name) => (params.get(name) ?? "").trim());
	const parts = [title, text, url && !text!.includes(url) ? url : ""].filter(Boolean);
	return parts.length > 0 ? parts.join("\n").slice(0, 8_000) : undefined;
}

export function takeShareFromLocation(): string | undefined {
	if (typeof location === "undefined" || location.pathname !== "/share") return undefined;
	shared = sharedText(
		new URLSearchParams(
			["title", "text", "url"].flatMap((name) => {
				const value = viewParam(name);
				return value === null ? [] : [[name, value]];
			}),
		),
	);
	history.replaceState(null, "", "/");
	return shared;
}

export function clearShare(): void {
	shared = undefined;
}

export function sendShareTo(botId: string): void {
	if (shared === undefined) return;
	draft = { botId, text: shared };
	shared = undefined;
	for (const listener of listeners) listener(botId);
}

export function takeDraftFor(botId: string | undefined): string | undefined {
	if (!draft || draft.botId !== botId) return undefined;
	const text = draft.text;
	draft = undefined;
	return text;
}

export function onShareSent(listener: Listener): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function useShareSent(listener: Listener): void {
	const latest = useRef(listener);
	useLayoutEffect(() => {
		latest.current = listener;
	});
	useEffect(() => onShareSent((botId) => latest.current(botId)), []);
}
