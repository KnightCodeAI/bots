// Reading something aloud for a bot, in the voice the owner chose for it on this device: this computer's own voice (the
// default, no key), or an OpenAI or ElevenLabs voice spoken by the API with the owner's key.
import type { ApiClient } from "@bots/protocol";
import { listeningLanguage, spokenWith, voiceSource } from "../../../framework/voice-prefs.ts";
import { speak, speakWithComputer } from "./speaker.ts";

/** Reads `text` aloud as `id`, in the bot's voice. False when there was nothing to say. */
export function sayAloud(api: Pick<ApiClient, "speakText">, id: string, text: string, botId: string | undefined) {
	const source = voiceSource(botId);
	if (source.kind === "system")
		return speakWithComputer(id, text, {
			...(source.name ? { name: source.name } : {}),
			rate: source.rate,
			...(listeningLanguage(botId) ? { lang: listeningLanguage(botId) } : {}),
		});
	return speak(
		id,
		async () => (await api.speakText({ text, ...spokenWith(botId) })).audio,
		source.provider === "gemini" ? "audio/wav" : "audio/mpeg",
	);
}
