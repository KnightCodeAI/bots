// A live call in the call bar's place: the microphone goes to OpenAI's live voice over WebRTC and the voice comes back
// at once, so the owner can talk over it and be heard. The server made the session with the owner's key (this page
// never sees it) and hands each request to the bot; this page holds only the media and a data channel that can hang up
// and shows what was heard and said. Without an OpenAI key it says so and offers a call that takes turns.
import type { Bot } from "@bots/protocol";
import { ApiError } from "@bots/protocol";
import { useRef, useState } from "react";
import { BotAvatar } from "../../../primitives/avatar/BotAvatar.tsx";
import { Mic, MicOff, PhoneCall } from "../../../primitives/icons/index.ts";
import { useStore } from "../../../client/store.ts";
import { spokenWith } from "../../../framework/voice-prefs.ts";
import { VoiceWaveform } from "./VoiceStrip.tsx";
import { useEventListener, useLatest, usePromise, pageWindow } from "../../../framework/hooks.ts";
import { delay } from "../../../framework/time.ts";

type Phase = "starting" | "live" | "ended" | "failed";

const CAPTION_CHARS = 240;
const HEARD_CHARS = 160;
/** How long the browser gathers its network candidates before the offer goes. */
const ICE_MS = 4_000;
const CONNECT_MS = 20_000;

/** What was heard and said so far, from one data channel event. */
export function applyCaption(
	current: { caption: string; heard: string },
	event: { type?: unknown; delta?: unknown },
): { caption: string; heard: string } {
	const delta = typeof event.delta === "string" ? event.delta : "";
	if (event.type === "session.output_transcript.delta")
		return { caption: (current.caption + delta).slice(-CAPTION_CHARS), heard: "" };
	if (event.type === "session.input_transcript.delta")
		return { caption: current.caption, heard: (current.heard + delta).slice(-HEARD_CHARS) };
	return current;
}

/** Resolves once the browser has its candidates (or after `ms`), so the offer carries them. */
function iceGathered(peer: RTCPeerConnection, ms: number): Promise<void> {
	if (peer.iceGatheringState === "complete") return Promise.resolve();
	return new Promise((resolve) => {
		const waited = new AbortController();
		const done = () => {
			peer.removeEventListener("icegatheringstatechange", check);
			waited.abort();
			resolve();
		};
		const check = () => peer.iceGatheringState === "complete" && done();
		void delay(ms, waited.signal).then(done, () => undefined);
		peer.addEventListener("icegatheringstatechange", check);
	});
}

export function LiveCallBar({ bot, onEnd, onTakeTurns }: { bot: Bot; onEnd: () => void; onTakeTurns: () => void }) {
	const store = useStore();
	const [phase, setPhase] = useState<Phase>("starting");
	const [problem, setProblem] = useState<{ text: string; noKey?: boolean }>();
	const [muted, setMuted] = useState(false);
	const [words, setWords] = useState({ caption: "", heard: "" });
	const microphone = useRef<MediaStream | null>(null);
	const hangUp = useRef<() => void>(() => undefined);
	const ended = useLatest(onEnd);

	// One call per mount and bot: it is set up here, and hung up when the bar goes or the bot changes.
	usePromise(
		async (signal) => {
			let peer: RTCPeerConnection | undefined;
			let channel: RTCDataChannel | undefined;
			let callId: string | undefined;
			// When the call connected, for its record in the chat.
			let startedAt: number | undefined;
			let connecting: AbortController | undefined;
			const audio = Object.assign(document.createElement("audio"), { autoplay: true });
			const release = () => {
				connecting?.abort();
				try {
					if (channel?.readyState === "open") channel.send(JSON.stringify({ type: "session.close" }));
				} catch {
					// The channel is already gone.
				}
				for (const track of microphone.current?.getTracks() ?? []) track.stop();
				microphone.current = null;
				peer?.close();
				audio.srcObject = null;
				if (callId) void store.api.endLiveCall({ callId }).catch(() => undefined);
				if (callId && startedAt)
					void store.api
						.recordCall({ botId: bot.id, startedAt, endedAt: Date.now(), turns: 0, approvals: 0, live: true })
						.catch(() => undefined);
				callId = undefined;
			};
			const fail = (text: string, noKey = false) => {
				if (signal.aborted) return;
				release();
				setProblem({ text, noKey });
				setPhase("failed");
			};
			hangUp.current = () => {
				release();
				ended.current();
			};
			signal.addEventListener("abort", release, { once: true });
			await (async () => {
				try {
					if (typeof RTCPeerConnection === "undefined" || !navigator.mediaDevices?.getUserMedia)
						return fail("Live calls need a microphone, and this window can't use one.");
					const stream = await navigator.mediaDevices.getUserMedia({
						audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
					});
					if (signal.aborted) return void stream.getTracks().forEach((track) => track.stop());
					microphone.current = stream;
					peer = new RTCPeerConnection();
					peer.ontrack = (event) => {
						audio.srcObject = new MediaStream([event.track]);
						void audio.play().catch(() => undefined);
					};
					peer.onconnectionstatechange = () => {
						if (peer?.connectionState === "connected") connecting?.abort();
						if (peer?.connectionState === "failed") fail("The call dropped.");
					};
					for (const track of stream.getAudioTracks()) peer.addTrack(track, stream);
					// The event channel must exist before the offer is made.
					channel = peer.createDataChannel("oai-events");
					channel.onmessage = (event) => {
						let parsed: { type?: unknown; delta?: unknown };
						try {
							parsed = JSON.parse(String(event.data)) as typeof parsed;
						} catch {
							return;
						}
						if (parsed.type === "session.started") setPhase("live");
						if (parsed.type === "session.closed") {
							release();
							setPhase("ended");
							ended.current();
							return;
						}
						setWords((current) => applyCaption(current, parsed));
					};
					channel.onopen = () => !signal.aborted && setPhase("live");
					await peer.setLocalDescription(await peer.createOffer());
					await iceGathered(peer, ICE_MS);
					const sdp = peer.localDescription?.sdp;
					if (signal.aborted) return;
					if (!sdp) return fail("The call could not start: no connection offer.");
					// The live voice is OpenAI's: an OpenAI voice chosen for the bot carries over; any other leaves its default.
					const chosen = spokenWith(bot.id);
					const voice = chosen.provider === "openai" ? chosen.voice : undefined;
					const answer = await store.api.startLiveCall({ botId: bot.id, sdp, ...(voice ? { voice } : {}) });
					callId = answer.callId;
					startedAt = Date.now();
					if (signal.aborted) return release();
					await peer.setRemoteDescription({ type: "answer", sdp: answer.sdp });
					connecting = new AbortController();
					void delay(CONNECT_MS, connecting.signal).then(
						() => fail("The call dropped: the audio could not connect."),
						() => undefined,
					);
				} catch (error) {
					if (error instanceof ApiError && error.code === "no_voice_key") return fail(error.message, true);
					if (error instanceof DOMException && error.name === "NotAllowedError")
						return fail("The microphone is blocked. Allow it for this site in your browser, then try again.");
					if (error instanceof DOMException && error.name === "NotFoundError")
						return fail("No microphone was found. Connect one, then try again.");
					fail(error instanceof Error ? error.message : String(error));
				}
			})();
		},
		[store, bot.id],
	);

	useEventListener<KeyboardEvent>(pageWindow, "keydown", (event) => {
		if (event.key === "Escape") hangUp.current();
	});

	const mute = (next: boolean) => {
		for (const track of microphone.current?.getAudioTracks() ?? []) track.enabled = !next;
		setMuted(next);
	};
	const status =
		phase === "failed"
			? (problem?.text ?? "The call stopped.")
			: phase === "starting"
				? "Connecting…"
				: phase === "ended"
					? "Call ended"
					: muted
						? "Muted"
						: "Live";

	return (
		<div className="kb-composer-dock kb-call" data-ref="call-bar" data-phase={phase === "live" ? "listening" : phase}>
			{(words.heard || words.caption) && phase === "live" && (
				<p className="kb-call__heard" data-ref="call-heard">
					{words.heard ? (
						<>
							<span className="kb-call__heard-label">You said</span> “{words.heard}”
						</>
					) : (
						<>
							<span className="kb-call__heard-label">{bot.name}</span> {words.caption}
						</>
					)}
				</p>
			)}
			<div className="kb-call__pill" role="group" aria-label={`Live call with ${bot.name}`}>
				<BotAvatar
					bot={bot}
					state={phase === "failed" ? "failed" : phase === "live" ? "listening" : "thinking"}
					size={28}
				/>
				<span className="kb-call__wave" aria-hidden>
					{phase === "live" && <VoiceWaveform />}
				</span>
				<span className="kb-call__status" role="status" data-ref="call-status">
					{status}
				</span>
				{problem?.noKey && (
					<button type="button" className="kb-browser__more" data-ref="call-take-turns" onClick={onTakeTurns}>
						Take turns instead
					</button>
				)}
				<button
					type="button"
					className="kb-composer-button kb-composer-button--quiet"
					aria-label={muted ? "Unmute" : "Mute"}
					aria-pressed={muted}
					title={muted ? "Unmute" : "Mute"}
					data-ref="call-mute"
					disabled={phase !== "live"}
					onClick={() => mute(!muted)}
				>
					{muted ? <MicOff size={16} strokeWidth={2} /> : <Mic size={16} strokeWidth={2} />}
				</button>
				<button
					type="button"
					className="kb-composer-button kb-call__end"
					aria-label="End call"
					title="End call (Esc)"
					data-ref="call-end"
					onClick={() => hangUp.current()}
				>
					<PhoneCall size={16} strokeWidth={2} />
				</button>
			</div>
		</div>
	);
}
