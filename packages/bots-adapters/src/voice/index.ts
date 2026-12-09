// Voice for the app: what the owner says into the message box or a call is heard with their own AI keys (OpenAI, Groq,
// OpenRouter, or a speech service that hears), and a reply is spoken by the speech service and voice they chose
// (providers.ts); the page's default is this computer's own voice, which needs no key. Nothing is kept: a clip is
// heard and dropped, and the spoken audio goes straight back to the page. `apiUrl` points them all at a stand-in in
// tests.
import type { CredentialStore } from "@knightcode/ai";
import { speakable } from "@knightcode/bots-core/voice";
import { hearingProvider, transcribeAudio } from "../meetings/transcribe.ts";
import { OPENAI_VOICES, SPEECH_PROVIDERS, type SpeechProviderId, speechProviders } from "./providers.ts";

export { LiveCallBusy, LiveCalls, type LiveCallsDeps } from "./live-calls.ts";
export { LiveSessionError } from "./live-call.ts";
export { SPEECH_PROVIDERS, type SpeechProviderId } from "./providers.ts";

/** The voices OpenAI's speech model offers; the first is the default. */
export const VOICES = OPENAI_VOICES;
export type Voice = (typeof VOICES)[number];

/** The longest text one request speaks (the services' own limit). */
export const SPEAK_MAX_CHARS = 4_000;

export interface VoiceConfig {
	credentials(accountId: string): CredentialStore;
	/** Tests: one address for hearing and every speech service. */
	apiUrl?: string;
}

/** The services a voice note may use when the owner chose none, in order: each needs no voice picked first. */
const NOTE_ORDER: readonly SpeechProviderId[] = ["openai", "elevenlabs", "deepgram", "grok"];
/** The services that hear, tried after OpenAI, Groq and OpenRouter. */
const HEARING_ORDER: readonly SpeechProviderId[] = ["deepgram", "elevenlabs", "fish", "cartesia"];

/** Why voice cannot do something for this account, in words the owner can act on. */
export class NoVoiceKey extends Error {}

const keyOf = async (store: CredentialStore, provider: string) => {
	const credential = (await store.read(provider).catch(() => undefined)) as { type?: string; key?: string } | undefined;
	return credential?.type === "api_key" && credential.key ? credential.key : undefined;
};
const openAiKey = (store: CredentialStore) => keyOf(store, "openai");

export function voice(config: VoiceConfig) {
	const providers = speechProviders(config.apiUrl ? { test: config.apiUrl } : {});
	const keyFor = (store: CredentialStore, id: SpeechProviderId) => keyOf(store, providers[id].credential);
	return {
		/** What this account can do: be heard, and each speech service, whether its key is added, with its voices. */
		async status(accountId: string): Promise<{
			hears: boolean;
			speaks: boolean;
			voices: readonly Voice[];
			providers: { id: SpeechProviderId; name: string; connected: boolean; voices: { id: string; name: string }[] }[];
		}> {
			const store = config.credentials(accountId);
			const listed = await Promise.all(
				SPEECH_PROVIDERS.map(async (id) => {
					const key = await keyFor(store, id);
					return {
						id,
						name: providers[id].name,
						connected: key !== undefined,
						voices: key ? await providers[id].voices(key).catch(() => []) : [],
					};
				}),
			);
			const hearsElsewhere = HEARING_ORDER.some((id) => listed.find((item) => item.id === id)?.connected);
			return {
				hears: (await hearingProvider(config, accountId)) !== undefined || hearsElsewhere,
				speaks: listed.some((item) => item.connected),
				voices: VOICES,
				providers: listed,
			};
		},
		/** Keeps the owner's key for a speech service once the service takes it; throws, in words, when it does not. */
		async connect(accountId: string, id: SpeechProviderId, apiKey: string): Promise<void> {
			const key = apiKey.trim();
			const checked = await providers[id].check(key);
			if (checked !== true) throw new NoVoiceKey(checked);
			await config.credentials(accountId).modify(providers[id].credential, async () => ({ type: "api_key", key }));
		},
		async disconnect(accountId: string, id: SpeechProviderId): Promise<void> {
			await config.credentials(accountId).delete(providers[id].credential);
		},
		/** The owner's OpenAI key, for a live call's session (it stays on the server). */
		liveKey: async (accountId: string) => openAiKey(config.credentials(accountId)),
		/** The words of one spoken clip. */
		async transcribe(accountId: string, body: Uint8Array, mime: string, language?: string): Promise<string> {
			if (await hearingProvider(config, accountId))
				return transcribeAudio(config, accountId, { name: "Voice.wav", mime, body }, language);
			const store = config.credentials(accountId);
			for (const id of HEARING_ORDER) {
				const key = await keyFor(store, id);
				if (key) return providers[id].hear!(key, body, mime, language);
			}
			throw new NoVoiceKey(
				"Talking to your bots uses your own AI key. Add an OpenAI, Groq, OpenRouter, Deepgram, ElevenLabs, Cartesia or Fish Audio key.",
			);
		},
		/**
		 * `text` (a reply's Markdown) as speech, or undefined when nothing in it is worth saying. `provider` picks the
		 * service; without one, the first the owner has a key for that needs no voice picked.
		 */
		async speak(
			accountId: string,
			text: string,
			voiceName?: string,
			speed?: number,
			provider?: SpeechProviderId,
		): Promise<{ bytes: Uint8Array; mime: string } | undefined> {
			const store = config.credentials(accountId);
			let chosen: { id: SpeechProviderId; key: string } | undefined;
			for (const id of provider ? [provider] : NOTE_ORDER) {
				const key = await keyFor(store, id);
				if (key) {
					chosen = { id, key };
					break;
				}
			}
			if (!chosen)
				throw new NoVoiceKey(
					provider
						? `This voice uses your own ${providers[provider].name} key. Add it in the bot's Advanced tab, under Voice chat.`
						: "Spoken audio uses your own key for a speech service (OpenAI, ElevenLabs, Deepgram or Grok). Add one, or pick this computer's voice.",
				);
			const said = speakable(text).slice(0, SPEAK_MAX_CHARS);
			if (!said) return undefined;
			// A voice named without a service is OpenAI's (as the app named them before there were others).
			const named = provider || chosen.id === "openai" ? voiceName : undefined;
			return providers[chosen.id].speak(chosen.key, said, named, speed);
		},
	};
}

export type BotsVoice = ReturnType<typeof voice>;
