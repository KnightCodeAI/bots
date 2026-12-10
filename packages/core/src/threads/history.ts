// A bot's conversation as the client sees it, read back from its stored deliveries (bot_frames): the newest full view
// with the ops after it applied. Any process can answer the history route this way, whichever one runs the bot.
import { applyImmutable, type Op } from "@knightcode/chord/delta";
import type { ConversationView } from "@bots/protocol";

/** One stored delivery: the frame's JSON text, as the bot's holder wrote it. */
export interface FrameText {
	kind: "view" | "ops";
	frame: string;
}

const EMPTY: ConversationView = { entries: [], running: false, hasEarlier: false };

/** The view after `frames` (the newest full view and what follows it, oldest first); empty when there are none. */
export function viewOfFrames(frames: readonly FrameText[]): ConversationView {
	let view = EMPTY;
	for (const stored of frames) {
		const frame = JSON.parse(stored.frame) as { view?: ConversationView; ops?: Op[] };
		view = stored.kind === "view" ? frame.view! : applyImmutable(view, frame.ops!);
	}
	return view;
}

export function sinceCleared(view: ConversationView, clearedAt: number | undefined): ConversationView {
	if (clearedAt === undefined) return view;
	const entries = view.entries.filter((entry) => entry.createdAt >= clearedAt);
	return entries.length === view.entries.length ? view : { ...view, entries, hasEarlier: false };
}

/** Up to `limit` entries before the entry `before` (or the newest), with whether there are earlier ones. */
export function historyPage(view: ConversationView, before?: string, limit = 50): ConversationView {
	const end = before ? view.entries.findIndex((entry) => entry.id === before) : view.entries.length;
	const stop = end < 0 ? view.entries.length : end;
	const start = Math.max(0, stop - limit);
	return { entries: view.entries.slice(start, stop), running: view.running, hasEarlier: view.hasEarlier || start > 0 };
}

/**
 * A routine's conversation within the bot's: its runs (a run from before runs named their routine, by its name) and
 * what the owner and the bot said in it.
 */
export function routineConversation(view: ConversationView, routine: { id: string; name: string }): ConversationView {
	return {
		...view,
		entries: view.entries.filter(
			(entry) =>
				(entry.kind === "routine-run" &&
					(entry.routineId === routine.id || (entry.routineId === undefined && entry.name === routine.name))) ||
				(entry.kind === "message" && entry.routineId === routine.id),
		),
	};
}
