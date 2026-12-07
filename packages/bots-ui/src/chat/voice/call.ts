// A voice call with a bot, taking turns (as dusk bot's "Take turns" calls do): the page listens until the owner stops
// talking, hears it with their own key, sends it as a message, waits for the bot's answer, reads it aloud, and listens
// again. The microphone is closed while the bot speaks, so it never hears itself. Everything said stays in the chat.
import { micProblem, type Recording } from "./recorder.ts";

export type CallPhase = "listening" | "hearing" | "thinking" | "speaking" | "error" | "ended";

export interface CallState {
	phase: CallPhase;
	muted: boolean;
	/** What the owner said last, as heard. */
	heard?: string;
	/** Why the call stopped working, in words the owner can act on. */
	problem?: string;
}

export interface CallDeps {
	/** Opens the microphone for one turn; the turn ends by itself after quiet that follows speech. */
	listen(): Promise<Recording>;
	/** The words of one clip. */
	hear(clip: Uint8Array): Promise<string>;
	/** Sends the words as a message and resolves to the bot's answer once it is done (undefined: no answer to say). */
	ask(words: string): Promise<string | undefined>;
	/** Reads the answer aloud; resolves once it has been read or stopped. */
	say(answer: string): Promise<void>;
	/** Stops reading aloud. */
	hush(): void;
}

/** Quiet this long after speech ends the owner's turn. */
export const TURN_END_MS = 900;

export class CallSession {
	state: CallState = { phase: "listening", muted: false };
	private readonly deps: CallDeps;
	private readonly listeners = new Set<() => void>();
	private readonly heardLevels = new Set<(level: number) => void>();
	private recording: Recording | undefined;
	private wake: (() => void) | undefined;
	private closed = false;

	constructor(deps: CallDeps) {
		this.deps = deps;
	}

	subscribe(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	private set(next: Partial<CallState>) {
		this.state = { ...this.state, ...next };
		for (const listener of this.listeners) listener();
	}

	/** The loudness of the owner's voice while their turn is open, turn after turn. */
	levels = (listener: (level: number) => void): (() => void) => {
		this.heardLevels.add(listener);
		return () => this.heardLevels.delete(listener);
	};

	/** Turns the microphone off (the bot can still finish speaking) or back on. */
	mute(muted: boolean): void {
		this.set({ muted });
		if (muted) this.recording?.cancel();
		this.wake?.();
	}

	/** Lets the owner cut the bot short and talk. */
	interrupt(): void {
		if (this.state.phase === "speaking") this.deps.hush();
	}

	hangUp(): void {
		if (this.closed) return;
		this.closed = true;
		this.recording?.cancel();
		this.deps.hush();
		this.wake?.();
		this.set({ phase: "ended" });
	}

	/** Runs turns until the call is hung up or the microphone fails. */
	async run(): Promise<void> {
		while (!this.closed) {
			if (this.state.muted) {
				this.set({ phase: "listening" });
				await new Promise<void>((resolve) => (this.wake = resolve));
				continue;
			}
			let recording: Recording;
			try {
				recording = await this.deps.listen();
			} catch (error) {
				if (!this.closed) this.set({ phase: "error", problem: micProblem(error) });
				return;
			}
			if (this.closed) return void recording.cancel();
			this.recording = recording;
			recording.levels((level) => {
				for (const listener of this.heardLevels) listener(level);
			});
			this.set({ phase: "listening" });
			await Promise.race([recording.ended, new Promise<void>((resolve) => (this.wake = resolve))]);
			this.recording = undefined;
			if (this.closed || this.state.muted) {
				recording.cancel();
				continue;
			}
			this.set({ phase: "hearing" });
			const clip = await recording.finish();
			if (!clip) continue;
			let words: string;
			try {
				words = (await this.deps.hear(clip)).trim();
			} catch (error) {
				if (!this.closed)
					this.set({
						phase: "error",
						problem: error instanceof Error ? error.message : "What you said could not be heard.",
					});
				return;
			}
			if (this.closed) return;
			if (!words) continue;
			this.set({ phase: "thinking", heard: words });
			const answer = await this.deps.ask(words).catch(() => undefined);
			if (this.closed) return;
			if (answer) {
				this.set({ phase: "speaking" });
				await this.deps.say(answer).catch(() => undefined);
			}
		}
	}
}

/** Whether a bot's answer to what was sent is complete: it is not working, and either answered or was seen working. */
export function answerAfter(
	entries: readonly { kind: string; id: string; role?: string; text?: string; streaming?: boolean }[],
	before: ReadonlySet<string>,
	running: boolean,
	sawRunning: boolean,
): { done: boolean; text: string } {
	const fresh = entries.filter(
		(entry) => !before.has(entry.id) && entry.kind === "message" && entry.role === "assistant" && !entry.streaming,
	);
	const text = fresh
		.map((entry) => entry.text ?? "")
		.join("\n\n")
		.trim();
	return { done: !running && (fresh.length > 0 || sawRunning), text };
}
