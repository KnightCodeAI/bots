import type { ApiClient } from "@heygofer/protocol";
import { listeningLanguage, spokenWith, voiceSource } from "../../../framework/voice-prefs.ts";
import { speak, speakWithComputer } from "./speaker.ts";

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
