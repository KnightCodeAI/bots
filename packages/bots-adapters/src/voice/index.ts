// Voice for the app: what the owner says into the message box or a call is heard with their own AI keys (OpenAI, Groq,
// else OpenRouter), and a reply is spoken with their OpenAI key. Nothing is kept: a clip is heard and dropped, and the
// spoken audio goes straight back to the page. `apiUrl` points both at an emulator in tests.
import type { CredentialStore } from "@knightcode/ai";
import { speakable } from "@knightcode/bots-core/voice";
import { hearingProvider, transcribeAudio } from "../meetings/transcribe.ts";

export { LiveCallBusy, LiveCalls, type LiveCallsDeps } from "./live-calls.ts";
export { LiveSessionError } from "./live-call.ts";

/** The voices OpenAI's speech model offers; the first is the default. */
export const VOICES = [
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
export type Voice = (typeof VOICES)[number];

/** The longest text one request speaks (the service's own limit). */
export const SPEAK_MAX_CHARS = 4_000;

export interface VoiceConfig {
	credentials(accountId: string): CredentialStore;
	/** Tests: one address for hearing and speaking. */
	apiUrl?: string;
}

/** Why voice cannot do something for this account, in words the owner can act on. */
export class NoVoiceKey extends Error {}

const openAiKey = async (store: CredentialStore) => {
	const credential = (await store.read("openai").catch(() => undefined)) as { type?: string; key?: string } | undefined;
	return credential?.type === "api_key" && credential.key ? credential.key : undefined;
};

export function voice(config: VoiceConfig) {
	return {
		/** Whether this account can be heard and can hear its bots, and with what. */
		async status(accountId: string): Promise<{ hears: boolean; speaks: boolean; voices: readonly Voice[] }> {
			const store = config.credentials(accountId);
			return {
				hears: (await hearingProvider(config, accountId)) !== undefined,
				speaks: (await openAiKey(store)) !== undefined,
				voices: VOICES,
			};
		},
		/** The owner's OpenAI key, for a live call's session (it stays on the server). */
		liveKey: async (accountId: string) => openAiKey(config.credentials(accountId)),
		/** The words of one spoken clip. */
		async transcribe(accountId: string, body: Uint8Array, mime: string, language?: string): Promise<string> {
			if (!(await hearingProvider(config, accountId)))
				throw new NoVoiceKey(
					"Talking to your bots uses your own AI key. Add an OpenAI, Groq or OpenRouter key in Settings, AI providers.",
				);
			return transcribeAudio(config, accountId, { name: "Voice.wav", mime, body }, language);
		},
		/** `text` (a reply's Markdown) as speech: MP3 bytes, or undefined when nothing in it is worth saying. */
		async speak(accountId: string, text: string, voiceName?: string, speed?: number): Promise<Uint8Array | undefined> {
			const key = await openAiKey(config.credentials(accountId));
			if (!key) throw new NoVoiceKey("Hearing your bots uses your own OpenAI key. Add it in Settings, AI providers.");
			const said = speakable(text).slice(0, SPEAK_MAX_CHARS);
			if (!said) return undefined;
			const response = await fetch(`${config.apiUrl ?? "https://api.openai.com/v1"}/audio/speech`, {
				method: "POST",
				headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
				body: JSON.stringify({
					model: "gpt-4o-mini-tts",
					input: said,
					voice: VOICES.includes(voiceName as Voice) ? voiceName : VOICES[0],
					response_format: "mp3",
					...(speed && speed >= 0.5 && speed <= 2 ? { speed } : {}),
				}),
				signal: AbortSignal.timeout(60_000),
			});
			if (!response.ok) throw new Error(`OpenAI answered ${response.status}`);
			return new Uint8Array(await response.arrayBuffer());
		},
	};
}

export type BotsVoice = ReturnType<typeof voice>;
