// A voice call with a bot, taking turns: the page listens until the owner stops
// talking, hears it with their own key, sends it as a message, waits for the bot's answer, reads it aloud, and listens
// again. With talking over on (`bargeIn`), the microphone listens while the bot speaks, and a voice that lasts cuts it
// short and becomes the owner's turn; otherwise it is closed then, so the bot never hears itself. An approval the bot
// waits on is read out, and only a clear yes or no answers it (asked once more, then left on the screen). Everything
// said stays in the chat. The talking over and the spoken approvals follow dusk bot's voice calls
// (https://github.com/DuskBotAI/duskbot, src/lib/voice-call/session.ts), used with its maintainer's permission.
import { FRAME_MS, micProblem, type Recording } from "./recorder.ts";
import { approvalQuestion, spokenDecision } from "./turns.ts";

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
	/** Waits for the bot's next answer when something other than words moved it on (an approval answered). */
	awaitAnswer?(): Promise<string | undefined>;
	/** An approval the bot waits on in this chat, which the call can read out. */
	pendingApproval?(): { id: string; title: string } | undefined;
	/** Answers an approval. */
	decide?(id: string, decision: "allow" | "deny"): Promise<void>;
	/** Talking over the bot: how loud (0 to 1) and how long a voice must be to cut it short. Unset: the mic is closed. */
	bargeIn?: { level: number; ms: number };
	/** The bot's name, for what the call says. */
	name?: string;
}

/** How long a spoken answer to an approval is waited for. */
const APPROVAL_ANSWER_MS = 20_000;
/** The first moments of the bot's speech never count as talking over it (its echo may come before the canceller adapts). */
const BARGE_GRACE_MS = 300;

/** Quiet this long after speech ends the owner's turn. */
export const TURN_END_MS = 900;

export class CallSession {
	state: CallState = { phase: "listening", muted: false };
	/** What the call did, for its record in the chat: the owner's turns sent, and approvals answered by voice. */
	readonly counts = { turns: 0, approvals: 0 };
	/** A recording the owner started by talking over the bot: the next turn, already open. */
	private carried: Recording | undefined;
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
				recording = this.carried ?? (await this.deps.listen());
			} catch (error) {
				if (!this.closed) this.set({ phase: "error", problem: micProblem(error) });
				return;
			}
			this.carried = undefined;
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
			this.counts.turns += 1;
			const answer = await this.deps.ask(words).catch(() => undefined);
			if (this.closed) return;
			await this.respond(answer);
		}
	}

	/** Says the answer, then reads out any approval the bot waits on and takes a clear spoken yes or no for it. */
	private async respond(first: string | undefined): Promise<void> {
		let answer = first;
		for (let round = 0; round < 5 && !this.closed; round++) {
			if (answer) {
				this.carried = await this.speak(answer);
				// The owner talked over the bot: their turn is open, and what they say comes first.
				if (this.carried || this.closed) return;
			}
			const approval = this.deps.pendingApproval?.();
			if (!approval || !this.deps.decide || this.state.muted) return;
			const decision = await this.askApproval(approval);
			if (!decision || this.closed) return;
			await this.deps.decide(approval.id, decision).catch(() => undefined);
			this.counts.approvals += 1;
			this.set({ phase: "thinking" });
			answer = await (this.deps.awaitAnswer?.() ?? Promise.resolve(undefined)).catch(() => undefined);
		}
	}

	/** Reads `text` aloud; with talking over on, resolves to the owner's turn when they cut in, else undefined. */
	private async speak(text: string): Promise<Recording | undefined> {
		this.set({ phase: "speaking" });
		const barge = this.deps.bargeIn;
		if (!barge || this.state.muted) {
			await this.deps.say(text).catch(() => undefined);
			return undefined;
		}
		let listening: Recording | undefined;
		try {
			listening = await this.deps.listen();
		} catch {
			listening = undefined;
		}
		const started = Date.now();
		let voiced = 0;
		let barged = false;
		const stop = listening?.levels((level) => {
			if (barged || Date.now() - started < BARGE_GRACE_MS) return;
			voiced = level > barge.level ? voiced + FRAME_MS : 0;
			if (voiced >= barge.ms) {
				barged = true;
				this.deps.hush();
			}
		});
		await this.deps.say(text).catch(() => undefined);
		stop?.();
		if (barged && listening && !this.closed) return listening;
		listening?.cancel();
		return undefined;
	}

	/** Asks for an approval out loud: a clear yes or no, asked once more when unclear, else left on the screen. */
	private async askApproval(approval: { id: string; title: string }): Promise<"allow" | "deny" | undefined> {
		const name = this.deps.name ?? "Your bot";
		for (let attempt = 0; attempt < 2 && !this.closed; attempt++) {
			this.set({ phase: "speaking" });
			await this.deps
				.say(attempt === 0 ? approvalQuestion(name, approval.title) : "I need a clear yes or no. Should it?")
				.catch(() => undefined);
			if (this.closed) return undefined;
			let recording: Recording;
			try {
				recording = await this.deps.listen();
			} catch {
				return undefined;
			}
			this.set({ phase: "listening" });
			await Promise.race([recording.ended, new Promise<void>((resolve) => setTimeout(resolve, APPROVAL_ANSWER_MS))]);
			if (this.closed) return void recording.cancel();
			this.set({ phase: "hearing" });
			const clip = await recording.finish();
			const words = clip ? ((await this.deps.hear(clip).catch(() => "")) ?? "").trim() : "";
			if (words) this.set({ heard: words });
			const decision = spokenDecision(words);
			if (decision) {
				this.set({ phase: "speaking" });
				await this.deps.say(decision === "allow" ? "Okay." : "Okay, it won't.").catch(() => undefined);
				return decision;
			}
		}
		if (!this.closed) {
			this.set({ phase: "speaking" });
			await this.deps.say("I'll leave it on your screen.").catch(() => undefined);
		}
		return undefined;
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
		// Quick updates ("beat-" rows) are the app's notes while the bot works, not its answer.
		(entry) =>
			!before.has(entry.id) &&
			!entry.id.startsWith("beat-") &&
			entry.kind === "message" &&
			entry.role === "assistant" &&
			!entry.streaming,
	);
	const text = fresh
		.map((entry) => entry.text ?? "")
		.join("\n\n")
		.trim();
	return { done: !running && (fresh.length > 0 || sawRunning), text };
}
