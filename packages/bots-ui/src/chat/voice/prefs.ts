// How each bot sounds and hears on this device: its voice, how fast it speaks, and the language it listens for. Kept in
// this browser only, like a volume setting; a reply read aloud, a call and dictation all use them.
import { useSyncExternalStore } from "react";

export interface VoicePrefs {
	/** One of the speech service's voices; unset is its default. */
	voice?: string;
	/** 0.75 to 1.5; unset is 1. */
	speed?: number;
	/** A language code ("en", "hi"); unset is this browser's language. */
	language?: string;
	/** How a call goes: taking turns (the default), or live, talking over each other with OpenAI's live voice. */
	call?: "live";
}

/** The voices the speech service offers (OpenAI's), the first its default. */
export const VOICE_NAMES = [
	"marin",
	"cedar",
	"alloy",
	"ash",
	"ballad",
	"coral",
	"echo",
	"fable",
	"nova",
	"onyx",
	"sage",
	"shimmer",
	"verse",
] as const;

export const SPEEDS = [0.75, 1, 1.25, 1.5] as const;

/** Languages offered for listening; any other is still heard when "Auto-detect" is chosen. */
export const LANGUAGES: readonly { code: string; name: string }[] = [
	{ code: "en", name: "English" },
	{ code: "hi", name: "Hindi" },
	{ code: "es", name: "Spanish" },
	{ code: "fr", name: "French" },
	{ code: "de", name: "German" },
	{ code: "pt", name: "Portuguese" },
	{ code: "it", name: "Italian" },
	{ code: "ja", name: "Japanese" },
	{ code: "zh", name: "Chinese" },
	{ code: "ar", name: "Arabic" },
];

const KEY = "kb-voice-prefs";
const listeners = new Set<() => void>();
let cache: Record<string, VoicePrefs> | undefined;

function all(): Record<string, VoicePrefs> {
	if (cache) return cache;
	try {
		const kept = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown;
		cache = kept && typeof kept === "object" && !Array.isArray(kept) ? (kept as Record<string, VoicePrefs>) : {};
	} catch {
		cache = {};
	}
	return cache;
}

const EMPTY: VoicePrefs = {};

/** A bot's voice settings on this device. */
export function voicePrefs(botId: string | undefined): VoicePrefs {
	return (botId && all()[botId]) || EMPTY;
}

/** Changes a bot's voice settings; an undefined field goes back to its default. */
export function setVoicePrefs(botId: string, patch: VoicePrefs): void {
	const next = { ...voicePrefs(botId), ...patch };
	for (const key of Object.keys(next) as (keyof VoicePrefs)[]) if (next[key] === undefined) delete next[key];
	cache = { ...all(), [botId]: next };
	try {
		localStorage.setItem(KEY, JSON.stringify(cache));
	} catch {
		// Storage off: the choice lasts this visit.
	}
	for (const listener of listeners) listener();
}

/** A bot's voice settings, kept current. */
export function useVoicePrefs(botId: string | undefined): VoicePrefs {
	return useSyncExternalStore(
		(listener) => {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		() => voicePrefs(botId),
		() => EMPTY,
	);
}

/** The language to listen for: the bot's choice, else this browser's. */
export const listeningLanguage = (botId: string | undefined) =>
	voicePrefs(botId).language ?? (typeof navigator === "undefined" ? undefined : navigator.language);

/** How a bot speaks, as the speech route takes it. */
export function spokenWith(botId: string | undefined): { voice?: string; speed?: number } {
	const prefs = voicePrefs(botId);
	return { ...(prefs.voice ? { voice: prefs.voice } : {}), ...(prefs.speed ? { speed: prefs.speed } : {}) };
}

/** The language to listen for, as the hearing route takes it. */
export function heardIn(botId: string | undefined): { language?: string } {
	const language = listeningLanguage(botId);
	return language ? { language } : {};
}
