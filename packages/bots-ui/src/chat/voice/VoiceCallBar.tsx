// Adapted from dusk bot (https://github.com/DuskBotAI/duskbot), src/components/VoiceCallBar.tsx (its layout), used with
// its maintainer's permission; see THIRD-PARTY-NOTICES.md. Copyright 2026 dusk bot.
// The call bar: while the owner is on a call with a bot it takes the message box's place, with the bot's face, the voice
// as a waveform, what is happening now, mute and hang up. What the owner said last shows above it. Esc hangs up.
import type { Bot, ConversationView } from "@knightcode/bots-protocol";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BotAvatar } from "../../avatar/BotAvatar.tsx";
import type { AvatarState } from "../../avatar/sequencer.ts";
import { Mic, MicOff, PhoneCall } from "../../icons/index.ts";
import { useStore } from "../../state/store.ts";
import { answerAfter, type CallPhase, CallSession, type CallState, TURN_END_MS } from "./call.ts";
import { clipToBase64, record } from "./recorder.ts";
import { heardIn, spokenWith } from "./prefs.ts";
import { speak, stopSpeaking } from "./speaker.ts";
import { VoiceWaveform } from "./VoiceStrip.tsx";

/** The longest the call waits for an answer before listening again. */
const ANSWER_WAIT_MS = 5 * 60_000;

const IDLE: CallState = { phase: "listening", muted: false };

const FACE: Record<CallPhase, AvatarState> = {
	listening: "listening",
	hearing: "dictating",
	thinking: "thinking",
	speaking: "streaming",
	error: "failed",
	ended: "idle",
};

export function VoiceCallBar({
	bot,
	view,
	onSend,
	onEnd,
}: {
	bot: Bot;
	view: ConversationView | undefined;
	/** Sends what was said as a message in this chat. */
	onSend: (words: string) => void;
	onEnd: () => void;
}) {
	const store = useStore();
	const viewRef = useRef(view);
	viewRef.current = view;
	// The answer being waited for: what was in the chat before, whether the bot was seen working, and where it goes.
	const waiting = useRef<
		{ before: Set<string>; sawRunning: boolean; resolve: (answer: string | undefined) => void } | undefined
	>(undefined);
	const sendRef = useRef(onSend);
	sendRef.current = onSend;

	const [session, setSession] = useState<CallSession>();
	// A session per mount (a development double mount hangs the first one up and starts another).
	useEffect(() => {
		const next = new CallSession({
			listen: () => record({ endpointMs: TURN_END_MS }),
			hear: async (clip) =>
				(
					await store.api.transcribeVoice({
						audio: clipToBase64(clip),
						mime: "audio/wav",
						...heardIn(bot.id),
					})
				).text,
			ask: (words) =>
				new Promise<string | undefined>((resolve) => {
					const timer = window.setTimeout(() => settle(undefined), ANSWER_WAIT_MS);
					const settle = (answer: string | undefined) => {
						window.clearTimeout(timer);
						waiting.current = undefined;
						resolve(answer);
					};
					waiting.current = {
						before: new Set((viewRef.current?.entries ?? []).map((entry) => entry.id)),
						sawRunning: false,
						resolve: settle,
					};
					sendRef.current(words);
				}),
			say: async (answer) => {
				await speak("call", async () => (await store.api.speakText({ text: answer, ...spokenWith(bot.id) })).audio);
			},
			hush: stopSpeaking,
		});
		setSession(next);
		void next.run();
		return () => next.hangUp();
	}, [store]);
	const state = useSyncExternalStore(
		(listener) => session?.subscribe(listener) ?? (() => {}),
		() => session?.state ?? IDLE,
	);

	// The bot's answer arrives through the chat as it always does; the call takes it from there once it is complete.
	useEffect(() => {
		const pending = waiting.current;
		if (!pending || !view) return;
		if (view.running) pending.sawRunning = true;
		const answer = answerAfter(view.entries, pending.before, view.running, pending.sawRunning);
		if (answer.done) pending.resolve(answer.text || undefined);
	}, [view]);

	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape" && !event.defaultPrevented) {
				event.preventDefault();
				onEnd();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onEnd]);

	const status =
		state.phase === "error"
			? (state.problem ?? "The call stopped.")
			: state.muted && state.phase === "listening"
				? "Muted"
				: {
						listening: "Listening…",
						hearing: "Hearing you…",
						thinking: `${bot.name} is thinking…`,
						speaking: `${bot.name} is speaking`,
						ended: "Call ended",
					}[state.phase];
	const yourTurn = state.phase === "listening" && !state.muted;

	return (
		<div className="kb-composer-dock kb-call" data-ref="call-bar" data-phase={state.phase}>
			{state.heard && (
				<p className="kb-call__heard" data-ref="call-heard">
					<span className="kb-call__heard-label">You said</span> “{state.heard}”
				</p>
			)}
			<div className="kb-call__pill" role="group" aria-label={`Voice call with ${bot.name}`}>
				<BotAvatar bot={bot} state={FACE[state.phase]} size={28} />
				<button
					type="button"
					className="kb-call__wave"
					aria-label={state.phase === "speaking" ? `Interrupt ${bot.name}` : status}
					disabled={state.phase !== "speaking"}
					onClick={() => session?.interrupt()}
				>
					{state.phase !== "error" && (
						<VoiceWaveform
							key={yourTurn ? "you" : "bot"}
							{...(yourTurn && session ? { levels: session.levels } : {})}
						/>
					)}
				</button>
				<span className="kb-call__status" role="status" data-ref="call-status">
					{status}
				</span>
				<button
					type="button"
					className="kb-composer-button kb-composer-button--quiet"
					aria-label={state.muted ? "Unmute" : "Mute"}
					aria-pressed={state.muted}
					title={state.muted ? "Unmute" : "Mute"}
					data-ref="call-mute"
					disabled={state.phase === "error"}
					onClick={() => session?.mute(!state.muted)}
				>
					{state.muted ? <MicOff size={16} strokeWidth={2} /> : <Mic size={16} strokeWidth={2} />}
				</button>
				<button
					type="button"
					className="kb-composer-button kb-call__end"
					aria-label="End call"
					title="End call (Esc)"
					data-ref="call-end"
					onClick={onEnd}
				>
					<PhoneCall size={16} strokeWidth={2} />
				</button>
			</div>
		</div>
	);
}
