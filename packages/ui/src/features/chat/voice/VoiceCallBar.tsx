// The call bar: while the owner is on a call with a bot it takes the message box's place, with the bot's face, the voice
// as a waveform, what is happening now, mute and hang up. What the owner said last shows above it. Esc hangs up.
import type { Bot, ConversationView } from "@bots/protocol";
import { useRef, useSyncExternalStore } from "react";
import { BotAvatar } from "../../../primitives/avatar/BotAvatar.tsx";
import type { AvatarState } from "../../../framework/avatar/sequencer.ts";
import { Mic, MicOff, PhoneCall } from "../../../primitives/icons/index.ts";
import { useStore } from "../../../client/store.ts";
import { answerAfter, type CallPhase, CallSession, type CallState, TURN_END_MS } from "./call.ts";
import { liveWords } from "./live-words.ts";
import { clipToBase64, record, type Recording } from "./recorder.ts";
import { heardIn, listeningLanguage, voiceSource } from "../../../framework/voice-prefs.ts";
import { turnQuietMs } from "./turns.ts";
import { sayAloud } from "./say.ts";
import { stopSpeaking } from "./speaker.ts";
import { VoiceWaveform } from "./VoiceStrip.tsx";
import { HEAR_LIMIT_MS, withinTime } from "./useDictation.ts";
import { useEventListener, useLatest, usePromise, pageWindow } from "../../../framework/hooks.ts";
import { delay } from "../../../framework/time.ts";

/** The longest the call waits for an answer before listening again. */
const ANSWER_WAIT_MS = 5 * 60_000;
/** How often, at most, the call says what the bot is doing while it works, and how long into the work it starts. */
const NARRATE_GAP_MS = 8_000;
const NARRATE_AFTER_MS = 3_000;

/**
 * One turn of the owner's: the microphone, with the browser's own recognizer alongside where it has one, so the turn
 * ends by how finished the words sound rather than after a fixed quiet.
 */
async function listenForTurn(lang: string | undefined): Promise<Recording> {
	const words = liveWords(lang);
	try {
		const recording = await record({ endpointMs: () => turnQuietMs(words?.latest(), TURN_END_MS) });
		const stop = () => words?.stop();
		void recording.ended.then(stop, stop);
		return {
			...recording,
			finish: () => {
				stop();
				return recording.finish();
			},
			cancel: () => {
				stop();
				recording.cancel();
			},
		};
	} catch (error) {
		words?.stop();
		throw error;
	}
}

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
	onSend,
	onEnd,
}: {
	bot: Bot;
	/** Sends what was said as a message in this chat. */
	onSend: (words: string) => void;
	onEnd: () => void;
}) {
	const store = useStore();
	const sendRef = useLatest(onSend);
	// The answer being waited for: what was in the chat before, whether the bot was seen working, and where it goes.
	const waiting = useRef<
		{ before: Set<string>; sawRunning: boolean; resolve: (answer: string | undefined) => void } | undefined
	>(undefined);
	// Approvals the call already read out, so each is asked once.
	const askedApprovals = useRef(new Set<string>());
	// While the bot works on what was said, the call says now and then what it is doing ("Searching the web").
	const narrated = useRef({ text: "", at: 0, thinkingSince: 0 });

	// A session per mount (a development double mount hangs the first one up and starts another). It watches the
	// bot's chat itself: the bot's answer and what it is doing arrive there as they always do, and the call takes them
	// from there.
	const session = usePromise(
		async (signal) => {
			const startedAt = Date.now();
			let latest: ConversationView | undefined;
			// The answer to what was sent (or to an approval answered), once the bot is done with it.
			const answer = (send?: string) =>
				new Promise<string | undefined>((resolve) => {
					const waited = new AbortController();
					const settle = (text: string | undefined) => {
						waited.abort();
						waiting.current = undefined;
						resolve(text);
					};
					void delay(ANSWER_WAIT_MS, waited.signal).then(
						() => settle(undefined),
						() => undefined,
					);
					waiting.current = {
						before: new Set((latest?.entries ?? []).map((entry) => entry.id)),
						sawRunning: false,
						resolve: settle,
					};
					if (send !== undefined) sendRef.current(send);
				});
			// The computer's own voice plays outside the page, where the echo canceller cannot take it out of the
			// microphone, so cutting in over it takes a louder, longer voice than over a speech service's audio.
			const computerVoice = voiceSource(bot.id).kind === "system";
			const next = new CallSession({
				name: bot.name,
				listen: () => listenForTurn(listeningLanguage(bot.id)),
				bargeIn: computerVoice ? { level: 0.08, ms: 320 } : { level: 0.04, ms: 160 },
				awaitAnswer: () => answer(),
				pendingApproval: () => {
					for (const entry of [...(latest?.entries ?? [])].reverse()) {
						if (entry.kind !== "card" || entry.card.type !== "approval") continue;
						const approval = entry.card.approval;
						// A purchase needs the owner's passkey: it stays on the screen.
						if (approval.state !== "pending" || approval.action.spend || askedApprovals.current.has(approval.id))
							continue;
						askedApprovals.current.add(approval.id);
						return { id: approval.id, title: approval.action.title };
					}
					return undefined;
				},
				decide: async (id, decision) => {
					await store.api.answerApproval({ id, decision });
				},
				hear: async (clip) =>
					(
						await withinTime(
							store.api.transcribeVoice({
								audio: clipToBase64(clip),
								mime: "audio/wav",
								...heardIn(bot.id),
							}),
							HEAR_LIMIT_MS,
						)
					).text,
				ask: (words) => answer(words),
				say: async (answer) => {
					await sayAloud(store.api, "call", answer, bot.id);
				},
				hush: stopSpeaking,
			});
			const narrate = () => {
				const said = narrated.current;
				if (next.state.phase !== "thinking") {
					said.thinkingSince = 0;
					return;
				}
				const now = Date.now();
				if (!said.thinkingSince) said.thinkingSince = now;
				const activity = latest?.activity?.trim();
				if (
					!activity ||
					activity === said.text ||
					now - said.thinkingSince < NARRATE_AFTER_MS ||
					now - said.at < NARRATE_GAP_MS
				)
					return;
				said.text = activity;
				said.at = now;
				void sayAloud(store.api, "call", activity, bot.id);
			};
			const stopWatching = store.socket.watch({ botId: bot.id }, (view) => {
				latest = view;
				const pending = waiting.current;
				if (pending) {
					if (view.running) pending.sawRunning = true;
					const done = answerAfter(view.entries, pending.before, view.running, pending.sawRunning);
					if (done.done) pending.resolve(done.text || undefined);
				}
				narrate();
			});
			const stopNarrating = next.subscribe(narrate);
			signal.addEventListener(
				"abort",
				() => {
					stopWatching();
					stopNarrating();
					next.hangUp();
					// The call's record in the chat, once something was said on it.
					if (next.counts.turns > 0)
						void store.api
							.recordCall({ botId: bot.id, startedAt, endedAt: Date.now(), ...next.counts })
							.catch(() => undefined);
				},
				{ once: true },
			);
			void next.run();
			return next;
		},
		[store],
	).data;
	const state = useSyncExternalStore(
		(listener) => session?.subscribe(listener) ?? (() => {}),
		() => session?.state ?? IDLE,
	);

	useEventListener<KeyboardEvent>(pageWindow, "keydown", (event) => {
		if (event.key === "Escape" && !event.defaultPrevented) {
			event.preventDefault();
			onEnd();
		}
	});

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
