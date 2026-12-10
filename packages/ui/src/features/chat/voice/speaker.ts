import { useSyncExternalStore } from "react";
import { delay } from "../../../framework/time.ts";

export type Speaking = { id: string; loading: boolean } | undefined;

let speaking: Speaking;
let audio: HTMLAudioElement | undefined;
let url: string | undefined;
let finished: (() => void) | undefined;
/** The line being said, held so the browser does not drop it before it ends. */
let utterance: SpeechSynthesisUtterance | undefined;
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
	// Only when something is being said: Chrome drops a line started right after a needless cancel.
	if (typeof speechSynthesis !== "undefined" && (speechSynthesis.speaking || speechSynthesis.pending))
		speechSynthesis.cancel();
	utterance = undefined;
	const done = finished;
	finished = undefined;
	done?.();
};

export function stopSpeaking(): void {
	release();
	set(undefined);
}

export async function speak(
	id: string,
	load: () => Promise<string | undefined>,
	mime = "audio/mpeg",
): Promise<boolean> {
	stopSpeaking();
	set({ id, loading: true });
	let base64: string | undefined;
	try {
		base64 = await load();
	} catch (error) {
		if (speaking?.id === id) set(undefined);
		throw error;
	}
	if (speaking?.id !== id || !speaking.loading) return true;
	if (!base64) {
		set(undefined);
		return false;
	}
	const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
	url = URL.createObjectURL(new Blob([bytes], { type: mime }));
	const player = new Audio(url);
	audio = player;
	set({ id, loading: false });
	await new Promise<void>((resolve, reject) => {
		finished = resolve;
		const fail = (error?: unknown) => {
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

export const nowSpeaking = (): Speaking => speaking;

export function useSpeaking(): Speaking {
	return useSyncExternalStore(subscribe, nowSpeaking, () => undefined);
}

export function plainForSpeech(markdown: string): string {
	return markdown
		.replace(/```[\s\S]*?```/g, " (a code block) ")
		.replace(/`([^`]*)`/g, "$1")
		.replace(/!\[[^\]]*\]\([^)]*\)/g, "")
		.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
		.replace(/https?:\/\/\S+/g, "a link")
		.replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
		.replace(/[*_~|]+/g, "")
		.replace(/\s+/g, " ")
		.trim();
}

function systemVoice(name: string | undefined, lang: string | undefined): SpeechSynthesisVoice | undefined {
	const voices = speechSynthesis.getVoices();
	return (
		(name ? voices.find((voice) => voice.name === name) : undefined) ??
		(lang ? voices.find((voice) => voice.lang.toLowerCase().startsWith(lang.toLowerCase())) : undefined) ??
		voices.find((voice) => voice.default)
	);
}

export async function speakWithComputer(
	id: string,
	text: string,
	options: { name?: string; rate?: number; lang?: string } = {},
): Promise<boolean> {
	stopSpeaking();
	if (typeof speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined")
		throw new Error(
			"This browser has no voice of its own. Pick an OpenAI or ElevenLabs voice in the bot's Advanced tab.",
		);
	const said = plainForSpeech(text);
	if (!said) return false;
	set({ id, loading: false });
	await new Promise<void>((resolve, reject) => {
		finished = resolve;
		const line = new SpeechSynthesisUtterance(said);
		utterance = line;
		const voice = systemVoice(options.name, options.lang);
		if (voice) line.voice = voice;
		if (options.lang) line.lang = options.lang;
		line.rate = options.rate ?? 1;
		line.onend = () => utterance === line && stopSpeaking();
		line.onerror = (event) => {
			if (utterance !== line) return;
			if (event.error === "interrupted" || event.error === "canceled") return stopSpeaking();
			finished = undefined;
			stopSpeaking();
			reject(new Error("This computer's voice could not read it."));
		};
		// A beat after any cancel, which Chrome otherwise applies to this line too.
		void delay(50).then(() => utterance === line && speechSynthesis.speak(line));
	});
	return true;
}
