import { useSyncExternalStore } from "react";

export interface VoicePrefs {
	voice?: string;
	speed?: number;
	language?: string;
	call?: "live";
}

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
	const bare = Object.entries(cache).filter(([, prefs]) => prefs.voice && !prefs.voice.includes(":"));
	if (bare.length) {
		cache = {
			...cache,
			...Object.fromEntries(bare.map(([id, prefs]) => [id, { ...prefs, voice: `openai:${prefs.voice}` }])),
		};
		try {
			localStorage.setItem(KEY, JSON.stringify(cache));
		} catch {}
	}
	return cache;
}

const EMPTY: VoicePrefs = {};

export const ALL_BOTS = "*";

export const ownVoicePrefs = (botId: string | undefined): VoicePrefs => (botId && all()[botId]) || EMPTY;

let merged = new Map<string, VoicePrefs>();
let mergedFrom: Record<string, VoicePrefs> | undefined;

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

export function setVoicePrefs(botId: string, patch: VoicePrefs): void {
	const next = { ...ownVoicePrefs(botId), ...patch };
	for (const key of Object.keys(next) as (keyof VoicePrefs)[]) if (next[key] === undefined) delete next[key];
	cache = { ...all(), [botId]: next };
	try {
		localStorage.setItem(KEY, JSON.stringify(cache));
	} catch {}
	for (const listener of listeners) listener();
}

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

export const listeningLanguage = (botId: string | undefined) =>
	voicePrefs(botId).language ?? (typeof navigator === "undefined" ? undefined : navigator.language);

export const SPEECH_SERVICES = ["openai", "elevenlabs", "deepgram", "cartesia", "gemini", "grok", "fish"] as const;
export type SpeechService = (typeof SPEECH_SERVICES)[number];

export type VoiceSource =
	| { kind: "system"; name?: string; rate: number }
	| { kind: "service"; provider: SpeechService; voice?: string; speed?: number };

export function voiceSource(botId: string | undefined): VoiceSource {
	const { voice, speed } = voicePrefs(botId);
	if (!voice || voice.startsWith("system:"))
		return { kind: "system", ...(voice ? { name: voice.slice("system:".length) } : {}), rate: speed ?? 1 };
	const at = voice.indexOf(":");
	const provider = voice.slice(0, at);
	if (!(SPEECH_SERVICES as readonly string[]).includes(provider)) return { kind: "system", rate: speed ?? 1 };
	return {
		kind: "service",
		provider: provider as SpeechService,
		voice: voice.slice(at + 1),
		...(speed ? { speed } : {}),
	};
}

export function spokenWith(botId: string | undefined): { voice?: string; speed?: number; provider?: SpeechService } {
	const source = voiceSource(botId);
	if (source.kind === "system") return {};
	return {
		provider: source.provider,
		...(source.voice ? { voice: source.voice } : {}),
		...(source.speed ? { speed: source.speed } : {}),
	};
}

export function heardIn(botId: string | undefined): { language?: string } {
	const language = listeningLanguage(botId);
	return language ? { language } : {};
}
