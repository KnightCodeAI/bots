import type { ComputerState } from "@bots/protocol";
import { useSyncExternalStore } from "react";
import { BOTS, type BotList, type BotsStore, computerKey } from "../../client/store.ts";

export interface Recording {
	botId: string;
	sessionId: string;
	startedAt: number;
}

let recording: Recording | undefined;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};
const set = (next: Recording | undefined) => {
	recording = next;
	for (const listener of listeners) listener();
};

export function useRecording(): Recording | undefined {
	return useSyncExternalStore(subscribe, () => recording);
}

export async function setControl(store: BotsStore, botId: string, take: boolean): Promise<void> {
	const next = await store.api.setControl({ botId, take });
	store.set<ComputerState>(computerKey(store.peek<BotList>(BOTS)?.bots.find((bot) => bot.id === botId)), () => next);
}

export async function startRecording(store: BotsStore, botId: string): Promise<void> {
	const { sessionId } = await store.api.startTeaching({ botId, goal: "A task the owner showed on the screen" });
	set({ botId, sessionId, startedAt: Date.now() });
	await setControl(store, botId, true);
}

export async function stopRecording(store: BotsStore, save: boolean): Promise<void> {
	const current = recording;
	if (!current) return;
	set(undefined);
	const { botId, sessionId } = current;
	await (save ? store.api.stopTeaching({ botId, sessionId }) : store.api.discardTeaching({ botId, sessionId }));
	await setControl(store, botId, false);
}

export function recordingTime(startedAt: number, now: number): string {
	const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
