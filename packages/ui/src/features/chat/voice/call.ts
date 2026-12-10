import { FRAME_MS, micProblem, type Recording } from "./recorder.ts";
import { approvalQuestion, spokenDecision } from "./turns.ts";
import { delay } from "../../../framework/time.ts";

export type CallPhase = "listening" | "hearing" | "thinking" | "speaking" | "error" | "ended";

export interface CallState {
	phase: CallPhase;
	muted: boolean;
	heard?: string;
	problem?: string;
}

export interface CallDeps {
	listen(): Promise<Recording>;
	hear(clip: Uint8Array): Promise<string>;
	ask(words: string): Promise<string | undefined>;
	say(answer: string): Promise<void>;
	hush(): void;
	awaitAnswer?(): Promise<string | undefined>;
	pendingApproval?(): { id: string; title: string } | undefined;
	decide?(id: string, decision: "allow" | "deny"): Promise<void>;
	bargeIn?: { level: number; ms: number };
	name?: string;
}

const APPROVAL_ANSWER_MS = 20_000;
/** The first moments of the bot's speech never count as talking over it (its echo may come before the canceller adapts). */
const BARGE_GRACE_MS = 300;

export const TURN_END_MS = 900;

export class CallSession {
	state: CallState = { phase: "listening", muted: false };
	readonly counts = { turns: 0, approvals: 0 };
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

	levels = (listener: (level: number) => void): (() => void) => {
		this.heardLevels.add(listener);
		return () => this.heardLevels.delete(listener);
	};

	mute(muted: boolean): void {
		this.set({ muted });
		if (muted) this.recording?.cancel();
		this.wake?.();
	}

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

	private async respond(first: string | undefined): Promise<void> {
		let answer = first;
		for (let round = 0; round < 5 && !this.closed; round++) {
			if (answer) {
				this.carried = await this.speak(answer);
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
			await Promise.race([recording.ended, delay(APPROVAL_ANSWER_MS)]);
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

export function answerAfter(
	entries: readonly { kind: string; id: string; role?: string; text?: string; streaming?: boolean }[],
	before: ReadonlySet<string>,
	running: boolean,
	sawRunning: boolean,
): { done: boolean; text: string } {
	const fresh = entries.filter(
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
