// Adapted from dusk bot (https://github.com/DuskBotAI/duskbot), src/lib/fish-speech.ts, used with its maintainer's
// permission; see THIRD-PARTY-NOTICES.md. Copyright 2026 dusk bot.
// The page records the microphone at 16 kHz, keeps the speech with a short lead before it and tail after it (silence
// before anyone spoke is dropped), and hands it back as one WAV clip, which the API hears with the owner's own key. With
// `endpointMs` (a call), quiet that long after speech ends the turn by itself; without it (dictation) only finish does.

export const SAMPLE_RATE = 16_000;
const FRAME_SAMPLES = 1024;
export const FRAME_MS = (FRAME_SAMPLES / SAMPLE_RATE) * 1000;
const SPEECH_RMS = 0.015;
const SPEECH_FRAMES = 3;
const LEAD_MS = 400;
const TAIL_MS = 400;
const CALL_TURN_MAX_MS = 60_000;
const MANUAL_MAX_MS = 5 * 60_000;

export function rms(frame: Float32Array): number {
	let sum = 0;
	for (const sample of frame) sum += sample * sample;
	return Math.sqrt(sum / (frame.length || 1));
}

export type Heard = "waiting" | "speaking" | "done";

/**
 * `endpointMs` set: quiet that long after speech ends the turn (a function: asked again at every quiet frame, so the
 * length can follow the words heard so far). Unset: only the cap ends it.
 */
export function createEndpointer(endpointMs: number | (() => number) | undefined, frameMs = FRAME_MS) {
	const cap = endpointMs === undefined ? MANUAL_MAX_MS : CALL_TURN_MAX_MS;
	let loud = 0;
	let quiet = 0;
	let elapsed = 0;
	let spoke = false;
	return (level: number): Heard => {
		elapsed += frameMs;
		if (level > SPEECH_RMS) {
			loud += 1;
			quiet = 0;
			if (loud >= SPEECH_FRAMES) spoke = true;
		} else {
			loud = 0;
			if (spoke) quiet += frameMs;
		}
		const needed = typeof endpointMs === "function" ? endpointMs() : endpointMs;
		if (elapsed >= cap || (needed !== undefined && spoke && quiet >= needed)) return "done";
		return spoke ? "speaking" : "waiting";
	};
}

/** Keeps the last LEAD_MS before speech starts and, once it does, everything up to a short tail after the last loud frame. */
export function createClip(frameMs = FRAME_MS) {
	const lead = Math.ceil(LEAD_MS / frameMs) + SPEECH_FRAMES;
	const tail = Math.ceil(TAIL_MS / frameMs);
	let frames: Float32Array[] = [];
	let spoke = false;
	let lastLoud = -1;
	return {
		push(frame: Float32Array, level: number, heard: Heard) {
			frames.push(frame);
			if (!spoke && heard === "waiting" && frames.length > lead) frames = frames.slice(-lead);
			if (heard !== "waiting") spoke = true;
			if (level > SPEECH_RMS) lastLoud = frames.length - 1;
		},
		get spoke() {
			return spoke;
		},
		frames: () => (spoke ? frames.slice(0, lastLoud + 1 + tail) : []),
	};
}

export function encodeWav(frames: Float32Array[], rate = SAMPLE_RATE): Uint8Array<ArrayBuffer> {
	const samples = frames.reduce((n, frame) => n + frame.length, 0);
	const out = new DataView(new ArrayBuffer(44 + samples * 2));
	const text = (at: number, value: string) => [...value].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
	text(0, "RIFF");
	out.setUint32(4, 36 + samples * 2, true);
	text(8, "WAVEfmt ");
	out.setUint32(16, 16, true);
	out.setUint16(20, 1, true);
	out.setUint16(22, 1, true);
	out.setUint32(24, rate, true);
	out.setUint32(28, rate * 2, true);
	out.setUint16(32, 2, true);
	out.setUint16(34, 16, true);
	text(36, "data");
	out.setUint32(40, samples * 2, true);
	let at = 44;
	for (const frame of frames) {
		for (const sample of frame) {
			const clamped = Math.max(-1, Math.min(1, sample));
			out.setInt16(at, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
			at += 2;
		}
	}
	return new Uint8Array(out.buffer);
}

/** Why the microphone could not be opened, in words the owner can act on. */
export function micProblem(error: unknown): string {
	const name = (error as { name?: string } | null)?.name;
	if (name === "NotAllowedError")
		return "The microphone is blocked for this site. Allow it in the browser's address bar.";
	if (name === "NotFoundError") return "No microphone was found.";
	return "The microphone could not be opened.";
}

/** One recording: its loudness as it goes, and its end. */
export interface Recording {
	/** Each frame's loudness (0 to about 1), for the waveform. Returns the way to stop listening. */
	levels(listener: (level: number) => void): () => void;
	/** Stops and gives the speech as a WAV clip; undefined when nobody spoke. */
	finish(): Promise<Uint8Array | undefined>;
	/** Stops and drops what was heard. */
	cancel(): void;
	/** Resolves once the turn ended by itself (a call's quiet after speech, or the length cap). */
	ended: Promise<void>;
}

/** Opens the microphone and starts listening; throws when it cannot be opened (micProblem says why). */
export async function record(options: { endpointMs?: number | (() => number) } = {}): Promise<Recording> {
	const stream = await navigator.mediaDevices.getUserMedia({
		audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
	});
	const context = new AudioContext({ sampleRate: SAMPLE_RATE });
	const source = context.createMediaStreamSource(stream);
	const processor = context.createScriptProcessor(FRAME_SAMPLES, 1, 1);
	const hear = createEndpointer(options.endpointMs);
	const clip = createClip();
	const listeners = new Set<(level: number) => void>();
	let open = true;
	let endTurn = () => {};
	const ended = new Promise<void>((resolve) => (endTurn = resolve));
	const release = () => {
		if (!open) return;
		open = false;
		processor.onaudioprocess = null;
		source.disconnect();
		processor.disconnect();
		for (const track of stream.getTracks()) track.stop();
		void context.close().catch(() => {});
	};
	processor.onaudioprocess = (event) => {
		if (!open) return;
		const frame = new Float32Array(event.inputBuffer.getChannelData(0));
		const level = rms(frame);
		const heard = hear(level);
		clip.push(frame, level, heard);
		for (const listener of listeners) listener(Math.min(1, level * 8));
		if (heard === "done") endTurn();
	};
	source.connect(processor);
	processor.connect(context.destination);
	void context.resume().catch(() => {});
	return {
		levels(listener) {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		async finish() {
			release();
			return clip.spoke ? encodeWav(clip.frames()) : undefined;
		},
		cancel: release,
		ended,
	};
}

/** The clip as base64, built in slices so a long one does not overflow the call stack. */
export function clipToBase64(bytes: Uint8Array): string {
	let binary = "";
	for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
	return btoa(binary);
}
