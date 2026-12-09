import { useSyncExternalStore } from "react";

export interface Prefs {
	sendWithEnter: boolean;
	streamReplies: boolean;
	confirmLinks: boolean;
	modelInComposer: boolean;
	waitWhileBusy: boolean;
	neutralBubbles: boolean;
	replySound: boolean;
}

export const DEFAULT_PREFS: Prefs = {
	sendWithEnter: true,
	streamReplies: true,
	confirmLinks: false,
	modelInComposer: false,
	waitWhileBusy: false,
	neutralBubbles: false,
	replySound: false,
};

const KEY = "kb.prefs";
const listeners = new Set<() => void>();
let current: Prefs | undefined;

function read(): Prefs {
	try {
		const stored = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Record<keyof Prefs, unknown>>;
		const picked = Object.fromEntries(
			(Object.keys(DEFAULT_PREFS) as (keyof Prefs)[])
				.filter((name) => typeof stored[name] === "boolean")
				.map((name) => [name, stored[name]]),
		);
		return { ...DEFAULT_PREFS, ...picked };
	} catch {
		return DEFAULT_PREFS;
	}
}

export function getPrefs(): Prefs {
	if (!current) {
		current = read();
		markDocument(current);
	}
	return current;
}

function markDocument(prefs: Prefs): void {
	if (typeof document === "undefined") return;
	if (prefs.neutralBubbles) document.documentElement.dataset.bubbles = "neutral";
	else delete document.documentElement.dataset.bubbles;
}

export function setPref<K extends keyof Prefs>(name: K, value: Prefs[K]): void {
	current = { ...getPrefs(), [name]: value };
	try {
		localStorage.setItem(KEY, JSON.stringify(current));
	} catch {}
	markDocument(current);
	for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function usePref<K extends keyof Prefs>(name: K): Prefs[K] {
	return useSyncExternalStore(
		subscribe,
		() => getPrefs()[name],
		() => DEFAULT_PREFS[name],
	);
}
