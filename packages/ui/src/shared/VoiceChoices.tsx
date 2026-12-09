// The bot's voice and the speech services behind it, in the Advanced tab's Voice chat group. The voice list holds this
// computer's own voices first (the default, free, no key), then each speech service's voices once the owner added its
// key. Each service has a row: Add key opens a field (the key is checked by the service before it is kept), Remove
// forgets it.
import { useEffect, useState } from "react";
import {
	ALL_BOTS,
	ownVoicePrefs,
	type SpeechService,
	setVoicePrefs,
	SPEECH_SERVICES,
	useVoicePrefs,
	voicePrefs,
} from "../framework/voice-prefs.ts";
import { Button } from "../primitives/Button.tsx";
import { Input } from "../primitives/Input.tsx";
import { Select } from "../primitives/Select.tsx";
import { useToast } from "../primitives/Toast.tsx";
import { useResource, useStore } from "../client/store.ts";

const SYSTEM_DEFAULT = "system";

/** This computer's voices, kept current (the browser lists them once loaded). */
function useComputerVoices(): SpeechSynthesisVoice[] {
	const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
		typeof speechSynthesis === "undefined" ? [] : speechSynthesis.getVoices(),
	);
	useEffect(() => {
		if (typeof speechSynthesis === "undefined") return;
		const update = () => setVoices(speechSynthesis.getVoices());
		update();
		speechSynthesis.addEventListener("voiceschanged", update);
		return () => speechSynthesis.removeEventListener("voiceschanged", update);
	}, []);
	return voices;
}

export function VoiceChoice({ botId }: { botId: string }) {
	useVoicePrefs(botId);
	// The bot's own choice; unset, it takes the voice set for all bots (Settings, Voice), else this computer's.
	const prefs = ownVoicePrefs(botId);
	const shared = botId === ALL_BOTS ? undefined : voicePrefs(ALL_BOTS).voice;
	const { data: status } = useResource("voice-status", (api) => api.voiceStatus({}));
	const computer = useComputerVoices();
	const options = [
		{ value: SYSTEM_DEFAULT, label: shared ? "Same as all bots" : "This computer (default)" },
		...computer.map((voice) => ({ value: `system:${voice.name}`, label: `Computer: ${voice.name}` })),
		...(status?.providers ?? [])
			.filter((service) => service.connected)
			.flatMap((service) =>
				service.voices.map((voice) => ({
					value: `${service.id}:${voice.id}`,
					label: `${service.name}: ${voice.name}`,
				})),
			),
	];
	// A voice chosen before (a bare OpenAI name) still shows as chosen.
	const value = !prefs.voice ? SYSTEM_DEFAULT : prefs.voice.includes(":") ? prefs.voice : `openai:${prefs.voice}`;
	const shown = options.some((option) => option.value === value)
		? options
		: [...options, { value, label: value.replace(/^(\w+):/, (_, name: string) => `${name}: `) }];
	return (
		<Select
			label="Voice"
			dataRef="voice-choice"
			value={value}
			onValueChange={(next) => setVoicePrefs(botId, { voice: next === SYSTEM_DEFAULT ? undefined : next })}
			options={shown}
		/>
	);
}

/** One row per speech service: whether its key is added, and Add key or Remove. */
export function VoiceServices() {
	const store = useStore();
	const toast = useToast();
	const { data: status } = useResource("voice-status", (api) => api.voiceStatus({}));
	const [adding, setAdding] = useState<SpeechService>();
	const [key, setKey] = useState("");
	const [busy, setBusy] = useState(false);
	const services = SPEECH_SERVICES.map(
		(id) => status?.providers?.find((service) => service.id === id) ?? { id, name: id, connected: false, voices: [] },
	);
	const save = async (id: SpeechService) => {
		setBusy(true);
		try {
			await store.api.connectSpeechProvider({ provider: id, apiKey: key });
			setAdding(undefined);
			setKey("");
			store.reload("voice-status");
		} catch (error) {
			toast({
				text: "That key was not added",
				detail: error instanceof Error ? error.message : undefined,
				tone: "warning",
			});
		} finally {
			setBusy(false);
		}
	};
	return (
		<>
			{services.map((service) => (
				<li key={service.id} className="kb-voice-service" data-ref={`voice-service-${service.id}`}>
					<div className="kb-group__row">
						<span>{service.name}</span>
						{service.connected ? (
							<button
								type="button"
								className="kb-browser__more"
								onClick={() =>
									void store.api
										.disconnectSpeechProvider({ provider: service.id as SpeechService })
										.then(() => store.reload("voice-status"))
								}
							>
								Remove key
							</button>
						) : (
							<button
								type="button"
								className="kb-browser__more"
								aria-expanded={adding === service.id}
								onClick={() => {
									setAdding(adding === service.id ? undefined : (service.id as SpeechService));
									setKey("");
								}}
							>
								Add key
							</button>
						)}
					</div>
					{adding === service.id && (
						<form
							className="kb-voice-service__form"
							onSubmit={(event) => {
								event.preventDefault();
								if (key.trim()) void save(service.id as SpeechService);
							}}
						>
							<Input
								type="password"
								autoComplete="off"
								aria-label={`${service.name} API key`}
								placeholder={`${service.name} API key`}
								value={key}
								onChange={(event) => setKey(event.target.value)}
							/>
							<Button variant="primary" size="sm" type="submit" disabled={!key.trim() || busy}>
								{busy ? "Checking…" : "Save"}
							</Button>
						</form>
					)}
				</li>
			))}
		</>
	);
}
