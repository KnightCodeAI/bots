// Quick updates while a bot works on the owner's message: an ack, a line on what they will get, and milestones on a
// long job, written by a small model in the bot's voice and posted in its chat (they never reach the bot's own
// conversation). The timing and the words' rules are in bots-core's threads/quick-updates.ts.
import { type BeatKind, beatPrompt, cleanBeat, dueBeat, generalAck, repeats } from "@knightcode/bots-core/threads";
import type { ConversationView } from "@knightcode/bots-protocol";

/** Quick updates' rows in the chat carry this id prefix, so a call or a reader can tell them from the bot's words. */
export const BEAT_ID_PREFIX = "beat-";

export interface QuickUpdatesDeps {
	name: string;
	purpose?: string;
	/** The chat as it is now. */
	view(): ConversationView;
	/** Asks the small model for one beat. */
	write(prompt: string): Promise<string>;
	/** Posts a beat in the chat as the bot's message. */
	post(id: string, text: string): Promise<void>;
	/** The stock acks this chat heard lately (newest last), shared across runs. */
	recentAcks: string[];
	now?: () => number;
	tickMs?: number;
}

/** Watches one run of the bot; returns the way to stop (the run ended). */
export function watchQuickUpdates(deps: QuickUpdatesDeps): () => void {
	const now = deps.now ?? Date.now;
	const started = now();
	const first = deps.view();
	const before = new Set(first.entries.map((entry) => entry.id));
	// What the owner asked: their newest message, if nothing has answered it yet. A run that carries on after the bot
	// already answered (a follow-up step, a card, another bot's reply) is not a new ask: no ack or plan for it.
	let ask = "";
	for (const entry of [...first.entries].reverse()) {
		if (entry.kind !== "message") continue;
		if (entry.role === "assistant" && entry.text.trim() !== "") break;
		if (entry.role === "user") {
			ask = entry.text;
			break;
		}
	}
	const sent: BeatKind[] = [];
	const said: string[] = [];
	const steps: string[] = [];
	let lastSaidAt = started;
	let writing = false;
	let stopped = false;
	let botSpokeCount = 0;
	let ackSaidGoal = false;

	const tick = async () => {
		if (stopped || writing) return;
		const view = deps.view();
		const activity = view.activity?.trim();
		if (activity && steps.at(-1) !== activity) steps.push(activity);
		const spoke = view.entries.filter(
			(entry) =>
				!before.has(entry.id) &&
				!entry.id.startsWith(BEAT_ID_PREFIX) &&
				entry.kind === "message" &&
				entry.role === "assistant" &&
				entry.text.trim() !== "",
		).length;
		if (spoke !== botSpokeCount) {
			botSpokeCount = spoke;
			lastSaidAt = now();
		}
		const kind = dueBeat({
			elapsedMs: now() - started,
			quietMs: now() - lastSaidAt,
			working: steps.length > 0 || view.running,
			botSpoke: botSpokeCount > 0,
			sent,
			ackSaidGoal,
			ask,
		});
		if (!kind) return;
		sent.push(kind);
		writing = true;
		try {
			const reply = await deps.write(
				beatPrompt(kind, {
					name: deps.name,
					...(deps.purpose ? { purpose: deps.purpose } : {}),
					ask,
					steps,
					said,
					minutes: Math.max(1, Math.round((now() - started) / 60_000)),
				}),
			);
			const cleaned = cleanBeat(kind, reply);
			if (!cleaned || stopped) return;
			const text = cleaned === "GENERAL" ? generalAck(deps.recentAcks) : cleaned;
			if (cleaned === "GENERAL") {
				deps.recentAcks.push(text);
				if (deps.recentAcks.length > 5) deps.recentAcks.shift();
			}
			// The bot said something itself while the line was being written: an ack or plan now would be late.
			const latest = deps.view();
			const spokeSince = latest.entries.some(
				(entry) =>
					!before.has(entry.id) &&
					!entry.id.startsWith(BEAT_ID_PREFIX) &&
					entry.kind === "message" &&
					entry.role === "assistant" &&
					entry.text.trim() !== "",
			);
			if ((kind !== "milestone" && spokeSince) || !latest.running) return;
			// A line that says again what was already said is not news.
			if (repeats(text, said)) return;
			if (kind === "ack" && cleaned !== "GENERAL") ackSaidGoal = true;
			await deps.post(`${BEAT_ID_PREFIX}${crypto.randomUUID()}`, text);
			said.push(text);
			lastSaidAt = now();
		} catch {
			// A beat that could not be written is skipped; the bot's own work goes on.
		} finally {
			writing = false;
		}
	};
	const timer = setInterval(() => void tick(), deps.tickMs ?? 500);
	(timer as { unref?: () => void }).unref?.();
	return () => {
		stopped = true;
		clearInterval(timer);
	};
}
