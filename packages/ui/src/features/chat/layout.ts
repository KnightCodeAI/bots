import type { Entry, RoutineRunEntry } from "@heygofer/protocol";

export type Place = "single" | "first" | "middle" | "last";

export type BotMessageEntry = Extract<Entry, { kind: "bot-message" }>;

export type Row =
	| { kind: "day"; key: string; at: number }
	| { kind: "entry"; key: string; entry: Entry; place: Place; run?: BotMessageEntry[]; runs?: RoutineRunEntry[] };

export const STAMP_GAP_MS = 30 * 60_000;

export function withRunAnswers(entries: readonly Entry[]): Entry[] {
	return entries.flatMap((entry): Entry[] =>
		entry.kind !== "routine-run" || entry.status === "quiet"
			? [entry]
			: [
					entry,
					...entry.messages.map((message): Entry => ({
						kind: "message",
						id: message.streaming || entry.id.startsWith("alongside-") ? `${entry.id}:${message.id}` : message.id,
						role: "assistant",
						text: message.text,
						createdAt: message.createdAt || entry.createdAt,
						...(message.streaming ? { streaming: true } : {}),
					})),
				],
	);
}

export function layoutEntries(all: readonly Entry[], timeZone?: string): Row[] {
	const entries = withRunAnswers(all);
	const dayOf = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
	const rows: Row[] = [];
	const stampBefore = (index: number) =>
		index === 0 ||
		dayOf.format(entries[index]!.createdAt) !== dayOf.format(entries[index - 1]!.createdAt) ||
		entries[index]!.createdAt - entries[index - 1]!.createdAt > STAMP_GAP_MS;
	for (const [index, entry] of entries.entries()) {
		if (stampBefore(index)) rows.push({ kind: "day", key: `day-${entry.id}`, at: entry.createdAt });
		const last = rows.at(-1);
		if (entry.kind === "bot-message") {
			if (last?.kind === "entry" && last.run) last.run.push(entry);
			else rows.push({ kind: "entry", key: entry.id, entry, place: "single", run: [entry] });
			continue;
		}
		if (entry.kind === "routine-run") {
			const quiet = entry.status === "quiet";
			const same = last?.kind === "entry" && last.runs?.[0] && sameRoutine(last.runs[0], entry);
			if (quiet && same) last.runs!.push(entry);
			else rows.push({ kind: "entry", key: entry.id, entry, place: "single", ...(quiet ? { runs: [entry] } : {}) });
			continue;
		}
		const joinsPrevious = index > 0 && sameSpeaker(entries[index - 1]!, entry) && !stampBefore(index);
		const joinsNext = index < entries.length - 1 && sameSpeaker(entry, entries[index + 1]!) && !stampBefore(index + 1);
		const place: Place = joinsPrevious ? (joinsNext ? "middle" : "last") : joinsNext ? "first" : "single";
		rows.push({ kind: "entry", key: entry.id, entry, place });
	}
	return rows;
}

const sameRoutine = (a: RoutineRunEntry, b: RoutineRunEntry) =>
	a.routineId && b.routineId ? a.routineId === b.routineId : a.name === b.name;

function sameSpeaker(a: Entry, b: Entry): boolean {
	return a.kind === "message" && b.kind === "message" && a.role === b.role && a.botId === b.botId;
}

export function bubblePlaces(place: Place, bubbles: readonly boolean[]): Place[] {
	const joinedAbove = place === "middle" || place === "last";
	const joinedBelow = place === "first" || place === "middle";
	return bubbles.map((bubble, index) => {
		if (!bubble) return "single";
		const above = index === 0 ? joinedAbove : bubbles[index - 1]!;
		const below = index === bubbles.length - 1 ? joinedBelow : bubbles[index + 1]!;
		return above ? (below ? "middle" : "last") : below ? "first" : "single";
	});
}
