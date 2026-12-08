// Laid out after dusk bot (https://github.com/DuskBotAI/duskbot), src/components/bot-panel/AdvancedTab.tsx, used with
// its maintainer's permission; see THIRD-PARTY-NOTICES.md. Copyright 2026 dusk bot.
// The bot panel's Advanced tab: what the bot made (its library), then its settings as short grouped rows. A row with a
// switch or a choice changes in place; a row with an arrow opens that setting's page inside the panel, with a way back.
import type { Bot, Notify } from "@knightcode/bots-protocol";
import { type ReactNode, useState } from "react";
import { BotSettings, type SettingsPage } from "../bot/BotSettings.tsx";
import { ChevronLeft, ChevronRight } from "../icons/index.ts";
import { LANGUAGES, SPEEDS, setVoicePrefs, useVoicePrefs, VOICE_NAMES } from "../chat/voice/prefs.ts";
import { Select } from "../primitives/Select.tsx";
import { Toggle } from "../primitives/Toggle.tsx";
import { BOTS, type BotList, useStore } from "../state/store.ts";
import { PaneLibrary } from "./PaneLibrary.tsx";
import { navigate } from "./routes.ts";

const TITLES: Record<SettingsPage, string> = {
	about: "Name and role",
	instructions: "Instructions",
	knowledge: "Knowledge files",
	apps: "Apps",
	tools: "Tools",
	sites: "Sites",
	computer: "Computer",
	team: "Bots it manages",
	caps: "Usage caps",
	share: "Share",
};

const AUTO = "auto";
const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export function PaneAdvanced({ bot, page: opened }: { bot: Bot; page?: SettingsPage }) {
	const store = useStore();
	const [page, setPage] = useState<SettingsPage | undefined>(opened);
	const voice = useVoicePrefs(bot.id);
	const update = async (patch: Partial<Bot>) => {
		const next = await store.api.updateBot({ botId: bot.id, ...patch });
		store.set<BotList>(BOTS, (list) => list && { ...list, bots: list.bots.map((b) => (b.id === next.id ? next : b)) });
	};

	if (page)
		return (
			<div className="kb-pane__stack kb-advanced-page" data-ref="advanced-page">
				<div className="kb-advanced-page__head">
					<button
						type="button"
						className="kb-advanced-page__back"
						aria-label="Back to Advanced"
						data-ref="advanced-back"
						onClick={() => setPage(undefined)}
					>
						<ChevronLeft size={16} strokeWidth={2} />
					</button>
					<h3 className="kb-advanced-page__title">{TITLES[page]}</h3>
				</div>
				<BotSettings bot={bot} page={page} />
			</div>
		);

	const off = bot.disabledTools?.length ?? 0;
	const sites = bot.sites?.only
		? `Only ${bot.sites.only.length}`
		: bot.sites?.never?.length
			? "Some blocked"
			: "Any site";
	return (
		<div className="kb-pane__stack" data-ref="advanced">
			<PaneLibrary bot={bot} />
			<Group title="Voice chat">
				<Row label="Voice">
					<Select
						label="Voice"
						dataRef="voice-choice"
						value={voice.voice ?? VOICE_NAMES[0]}
						onValueChange={(next) => setVoicePrefs(bot.id, { voice: next })}
						options={VOICE_NAMES.map((name, i) => ({
							value: name,
							label: i === 0 ? `${capitalised(name)} (default)` : capitalised(name),
						}))}
					/>
				</Row>
				<Row label="Speed">
					<Select
						label="Speed"
						value={String(voice.speed ?? 1)}
						onValueChange={(next) => setVoicePrefs(bot.id, { speed: Number(next) === 1 ? undefined : Number(next) })}
						options={SPEEDS.map((speed) => ({ value: String(speed), label: `${speed}x` }))}
					/>
				</Row>
				<Row label="Language">
					<Select
						label="Language"
						value={voice.language ?? AUTO}
						onValueChange={(next) => setVoicePrefs(bot.id, { language: next === AUTO ? undefined : next })}
						options={[
							{ value: AUTO, label: "Auto-detect" },
							...LANGUAGES.map((l) => ({ value: l.code, label: l.name })),
						]}
					/>
				</Row>
				<Row label="Calls">
					<Select
						label="Calls"
						dataRef="call-mode"
						value={voice.call ?? "turns"}
						onValueChange={(next) => setVoicePrefs(bot.id, { call: next === "live" ? "live" : undefined })}
						options={[
							{ value: "turns", label: "Take turns" },
							{ value: "live", label: "Live (OpenAI)" },
						]}
					/>
				</Row>
			</Group>
			<Group title="This bot">
				<Link label="Name and role" value={bot.purpose ? "Set" : "Not set"} onOpen={() => setPage("about")} />
				<Link
					label="Instructions"
					value={bot.instructions.trim() ? "Set" : "None"}
					onOpen={() => setPage("instructions")}
				/>
				<Link label="Knowledge files" onOpen={() => setPage("knowledge")} />
				<Link label="What it remembers" onOpen={() => navigate({ name: "bot", botId: bot.id, pane: "memory" })} />
			</Group>
			<Group title="Access">
				<Link label="Apps" value={`${bot.appIds.length} on`} onOpen={() => setPage("apps")} />
				<Link label="Tools" value={off ? `${off} off` : "All on"} onOpen={() => setPage("tools")} />
				<Link label="Sites" value={sites} onOpen={() => setPage("sites")} />
				<Link label="Computer" value={bot.computerAccess ? "On" : "Off"} onOpen={() => setPage("computer")} />
				<Link label="Bots it manages" onOpen={() => setPage("team")} />
			</Group>
			<Group title="How it works">
				<Row label="Notifications">
					<Select
						label="Notifications"
						value={bot.notify}
						onValueChange={(notify) => void update({ notify: notify as Notify })}
						options={[
							{ value: "finish", label: "When it finishes" },
							{ value: "input", label: "When it needs me" },
							{ value: "never", label: "Never" },
						]}
					/>
				</Row>
				<Row label="Automatic preparation">
					<Toggle
						label="Automatic preparation"
						checked={bot.preparation}
						onCheckedChange={(preparation) => void update({ preparation })}
					/>
				</Row>
				<Row label="Check tasks are finished">
					<Toggle
						label="Check that tasks are finished"
						checked={bot.finishCheck ?? true}
						onCheckedChange={(finishCheck) => void update({ finishCheck })}
					/>
				</Row>
				<Row label="Suggest skills">
					<Toggle
						label="Suggest skills from its work"
						checked={bot.suggestSkills ?? true}
						onCheckedChange={(suggestSkills) => void update({ suggestSkills })}
					/>
				</Row>
				<Row label="Show tools used">
					<Toggle
						label="Show tools used"
						checked={bot.showTools}
						onCheckedChange={(showTools) => void update({ showTools })}
					/>
				</Row>
				<Link label="Usage caps" value={bot.caps ? "Set" : "None"} onOpen={() => setPage("caps")} />
			</Group>
			<Group title="Share">
				<Link label="Share or export" onOpen={() => setPage("share")} />
			</Group>
		</div>
	);
}

function Group({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="kb-group">
			<div className="kb-group__title">{title}</div>
			<ul className="kb-group__list">{children}</ul>
		</section>
	);
}

function Row({ label, children }: { label: string; children: ReactNode }) {
	return (
		<li className="kb-group__row">
			<span>{label}</span>
			{children}
		</li>
	);
}

/** A row that opens its page: the setting, how it stands now, and an arrow. */
function Link({ label, value, onOpen }: { label: string; value?: string; onOpen: () => void }) {
	return (
		<li>
			<button type="button" className="kb-group__row kb-group__open" onClick={onOpen} data-ref="advanced-row">
				<span>{label}</span>
				<span className="kb-group__open-end">
					{value && <span className="kb-group__open-value">{value}</span>}
					<ChevronRight size={14} strokeWidth={2} aria-hidden />
				</span>
			</button>
		</li>
	);
}
