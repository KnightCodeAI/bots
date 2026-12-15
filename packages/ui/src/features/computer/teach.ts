import type { ComputerState } from "@heygofer/protocol";
import { BOTS, type BotList, type BotsStore, computerKey } from "../../client/store.ts";

export type Recording = NonNullable<ComputerState["recordings"]>[number];

export const recordingOf = (computer: ComputerState | undefined, botId: string): Recording | undefined =>
	computer?.recordings?.find((one) => one.botId === botId);

const computerOf = (store: BotsStore, botId: string) =>
	computerKey(store.peek<BotList>(BOTS)?.bots.find((bot) => bot.id === botId));

export async function setControl(store: BotsStore, botId: string, take: boolean): Promise<void> {
	const next = await store.api.setControl({ botId, take });
	store.set<ComputerState>(computerOf(store, botId), () => next);
}

export async function startRecording(store: BotsStore, botId: string): Promise<void> {
	await store.api.startTeaching({ botId, goal: "A task the owner showed on the screen" });
	await setControl(store, botId, true);
}

export async function stopRecording(store: BotsStore, recording: Recording, save: boolean): Promise<void> {
	const { botId, sessionId } = recording;
	store.set<ComputerState>(computerOf(store, botId), (computer) => {
		if (!computer) return computer;
		const { recordings, ...rest } = computer;
		const left = recordings?.filter((one) => one.sessionId !== sessionId);
		return left?.length ? { ...rest, recordings: left } : rest;
	});
	await (save ? store.api.stopTeaching({ botId, sessionId }) : store.api.discardTeaching({ botId, sessionId }));
	await setControl(store, botId, false);
}

export function recordingTime(startedAt: number, now: number): string {
	const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
