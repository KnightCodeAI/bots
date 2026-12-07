// Voice: talking to bots from the message box or a call, and hearing their replies, with the account's own AI keys.
// A clip is heard and dropped; spoken audio goes straight back. Without the key a route says which one to add.
import { NoVoiceKey } from "@knightcode/bots-adapters";
import { type Handlers, HttpError } from "./routes.ts";

/** A clip goes up to this size (the speech services' own limit). */
const CLIP_MAX_BYTES = 25 * 1024 * 1024;

const voiceCall = async <T>(work: () => Promise<T>): Promise<T> => {
	try {
		return await work();
	} catch (error) {
		if (error instanceof NoVoiceKey) throw new HttpError(409, "no_voice_key", error.message);
		throw new HttpError(502, "voice_failed", error instanceof Error ? error.message : String(error));
	}
};

export const VOICE_HANDLERS: Handlers = {
	voiceStatus: async (deps, principal) => {
		const status = await deps.voice?.status(principal.accountId);
		return status ? { ...status, voices: [...status.voices] } : { hears: false, speaks: false, voices: [] };
	},
	transcribeVoice: async (deps, principal, { audio, mime, language }) => {
		if (!deps.voice || !/^audio\//.test(mime)) throw new HttpError(400, "invalid", "Send an audio clip.");
		const bytes = Uint8Array.from(atob(audio), (char) => char.charCodeAt(0));
		if (!bytes.byteLength || bytes.byteLength > CLIP_MAX_BYTES) throw new HttpError(400, "invalid", "A clip goes up to 25 MB.");
		return { text: await voiceCall(() => deps.voice!.transcribe(principal.accountId, bytes, mime, language)) };
	},
	speakText: async (deps, principal, { text, voice, speed }) => {
		if (!deps.voice || !text.trim()) throw new HttpError(400, "invalid", "Nothing to say.");
		const audio = await voiceCall(() => deps.voice!.speak(principal.accountId, text, voice, speed));
		return audio ? { audio: Buffer.from(audio).toString("base64") } : {};
	},
};
