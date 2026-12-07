// One voice for the whole app: reading a reply aloud stops whatever was being read, and every message (and a call)
// can see what is being read now. The audio is MP3 from the API, spoken with the owner's own OpenAI key.
import { useSyncExternalStore } from "react";

/** What is being read: the message's id (or a call's turn), and whether its audio is still on its way. */
export type Speaking = { id: string; loading: boolean } | undefined;

let speaking: Speaking;
let audio: HTMLAudioElement | undefined;
let url: string | undefined;
let finished: (() => void) | undefined;
const listeners = new Set<() => void>();

const set = (next: Speaking) => {
	speaking = next;
	for (const listener of listeners) listener();
};

const release = () => {
	if (audio) {
		audio.onended = null;
		audio.onerror = null;
		audio.pause();
	}
	if (url) URL.revokeObjectURL(url);
	audio = undefined;
	url = undefined;
	const done = finished;
	finished = undefined;
	done?.();
};

/** Stops reading. */
export function stopSpeaking(): void {
	release();
	set(undefined);
}

/**
 * Reads `id` aloud from the audio `load` fetches (base64 MP3, or undefined when there is nothing worth saying). Resolves
 * once it has been read, stopped, or replaced (false when there was nothing to say); rejects when it could not be
 * fetched or played.
 */
export async function speak(id: string, load: () => Promise<string | undefined>): Promise<boolean> {
	stopSpeaking();
	set({ id, loading: true });
	let base64: string | undefined;
	try {
		base64 = await load();
	} catch (error) {
		if (speaking?.id === id) set(undefined);
		throw error;
	}
	// Stopped, or something else started, while the audio was on its way.
	if (speaking?.id !== id || !speaking.loading) return true;
	if (!base64) {
		set(undefined);
		return false;
	}
	const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
	url = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
	const player = new Audio(url);
	audio = player;
	set({ id, loading: false });
	await new Promise<void>((resolve, reject) => {
		finished = resolve;
		const fail = (error?: unknown) => {
			// Rejected, not resolved: stopping would otherwise settle it first.
			finished = undefined;
			stopSpeaking();
			reject(error instanceof Error ? error : new Error("The audio could not be played."));
		};
		player.onended = () => stopSpeaking();
		player.onerror = () => fail();
		player.play().catch(fail);
	});
	return true;
}

const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};

/** What is being read now. */
export const nowSpeaking = (): Speaking => speaking;

/** What is being read now, kept current. */
export function useSpeaking(): Speaking {
	return useSyncExternalStore(subscribe, nowSpeaking, () => undefined);
}
