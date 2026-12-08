// Voice: how all bots sound and hear on this device (a voice, its speed, the language listened for), and the speech
// services whose keys the owner added. A bot can still pick its own in its Advanced tab, which wins. After dusk bot's
// voice settings (https://github.com/DuskBotAI/duskbot), used with its maintainer's permission.
import { ALL_BOTS, LANGUAGES, SPEEDS, setVoicePrefs, useVoicePrefs } from "../chat/voice/prefs.ts";
import { Select } from "../primitives/Select.tsx";
import { VoiceChoice, VoiceServices } from "../shell/VoiceChoices.tsx";
import { SettingsCard, SettingsRow, SettingsSection } from "./parts.tsx";

const AUTO = "auto";

export function VoiceSettings() {
	const voice = useVoicePrefs(ALL_BOTS);
	return (
		<>
			<SettingsSection title="All bots">
				<SettingsCard>
					<SettingsRow
						first
						title="Voice"
						hint="Reads replies aloud and speaks on calls. A bot can pick its own in its Advanced tab."
						control={<VoiceChoice botId={ALL_BOTS} />}
					/>
					<SettingsRow
						title="Speed"
						control={
							<Select
								label="Speed"
								value={String(voice.speed ?? 1)}
								onValueChange={(next) =>
									setVoicePrefs(ALL_BOTS, { speed: Number(next) === 1 ? undefined : Number(next) })
								}
								options={SPEEDS.map((speed) => ({ value: String(speed), label: `${speed}x` }))}
							/>
						}
					/>
					<SettingsRow
						title="Language"
						hint="The language bots listen for when you talk to them."
						control={
							<Select
								label="Language"
								value={voice.language ?? AUTO}
								onValueChange={(next) => setVoicePrefs(ALL_BOTS, { language: next === AUTO ? undefined : next })}
								options={[
									{ value: AUTO, label: "Auto-detect" },
									...LANGUAGES.map((l) => ({ value: l.code, label: l.name })),
								]}
							/>
						}
					/>
				</SettingsCard>
			</SettingsSection>
			<SettingsSection
				title="Speech services"
				hint="This computer's own voice needs no key. Add a key for a service to use its voices; each key is checked with the service before it is kept."
			>
				<SettingsCard>
					<ul className="kb-group__list kb-voice-services">
						<VoiceServices />
					</ul>
				</SettingsCard>
			</SettingsSection>
		</>
	);
}
