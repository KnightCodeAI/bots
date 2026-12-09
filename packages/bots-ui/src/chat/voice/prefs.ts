// How each bot sounds and hears on this device: its voice, how fast it speaks, and the language it listens for. Kept in
// this browser only, like a volume setting; a reply read aloud, a call and dictation all use them. Settings, Voice sets
// them for all bots (ALL_BOTS); a bot's own choice in its Advanced tab wins, field by field.
import { useSyncExternalStore } from "react";

export interface VoicePrefs {
	/**
	 * Who speaks: unset is this computer's own voice (free, no key); "system:<name>" one of its voices; "elevenlabs:<id>"
	 * an ElevenLabs voice; any other value an OpenAI voice by name.
	 */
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

/** The key of the settings for all bots (Settings, Voice). */
export const ALL_BOTS = "*";

/** What a bot set itself, without the settings for all bots. */
export const ownVoicePrefs = (botId: string | undefined): VoicePrefs => (botId && all()[botId]) || EMPTY;

// One merged object per bot until the settings change, so readers that compare by identity see no change.
let merged = new Map<string, VoicePrefs>();
let mergedFrom: Record<string, VoicePrefs> | undefined;

/** A bot's voice settings on this device: its own choices over the settings for all bots. */
export function voicePrefs(botId: string | undefined): VoicePrefs {
	const kept = all();
	if (mergedFrom !== kept) {
		merged = new Map();
		mergedFrom = kept;
	}
	const key = botId ?? ALL_BOTS;
	const found = merged.get(key);
	if (found) return found;
	const shared = kept[ALL_BOTS];
	const own = botId ? kept[botId] : undefined;
	const value = key === ALL_BOTS || !shared ? (own ?? shared ?? EMPTY) : { ...shared, ...own };
	merged.set(key, value);
	return value;
}

/** Changes a bot's voice settings (or all bots', with ALL_BOTS); an undefined field goes back to its default. */
export function setVoicePrefs(botId: string, patch: VoicePrefs): void {
	const next = { ...ownVoicePrefs(botId), ...patch };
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

/** The speech services a voice may come from, with the owner's key. */
export const SPEECH_SERVICES = ["openai", "elevenlabs", "deepgram", "cartesia", "gemini", "grok", "fish"] as const;
export type SpeechService = (typeof SPEECH_SERVICES)[number];

/** Who speaks for a bot: this computer's voice (by name, or its default), or a speech service's voice. */
export type VoiceSource =
	| { kind: "system"; name?: string; rate: number }
	| { kind: "service"; provider: SpeechService; voice?: string; speed?: number };

export function voiceSource(botId: string | undefined): VoiceSource {
	const { voice, speed } = voicePrefs(botId);
	if (!voice || voice.startsWith("system:"))
		return { kind: "system", ...(voice ? { name: voice.slice("system:".length) } : {}), rate: speed ?? 1 };
	const at = voice.indexOf(":");
	const named = at > 0 ? voice.slice(0, at) : "";
	const provider = (SPEECH_SERVICES as readonly string[]).includes(named) ? (named as SpeechService) : "openai";
	return {
		kind: "service",
		provider,
		voice: provider === named ? voice.slice(at + 1) : voice,
		...(speed ? { speed } : {}),
	};
}

/** How a bot speaks, as the speech route takes it (a speech service's voice; none for this computer's). */
export function spokenWith(botId: string | undefined): { voice?: string; speed?: number; provider?: SpeechService } {
	const source = voiceSource(botId);
	if (source.kind === "system") return {};
	return {
		provider: source.provider,
		...(source.voice ? { voice: source.voice } : {}),
		...(source.speed ? { speed: source.speed } : {}),
	};
}

/** The language to listen for, as the hearing route takes it. */
export function heardIn(botId: string | undefined): { language?: string } {
	const language = listeningLanguage(botId);
	return language ? { language } : {};
}
