const DAY = 24 * 60 * 60 * 1000;

export interface Pace {
	percent: number;
	runsOutAt?: number;
}

export function paceOf(input: { start: number; end: number; now: number; used: number; total: number }): Pace {
	const { start, end, now, used, total } = input;
	const length = end - start;
	if (length <= 0) return { percent: 0 };
	const gone = Math.min(1, Math.max(0, (now - start) / length));
	const pace: Pace = { percent: Math.round(gone * 1000) / 10 };
	if (gone < 0.1 || used <= 0 || total <= 0 || used >= total) return pace;
	const runsOutAt = start + (now - start) * (total / used);
	return runsOutAt < end ? { ...pace, runsOutAt } : pace;
}

export function utcMonth(now: number): { start: number; end: number } {
	const at = new Date(now);
	return {
		start: Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), 1),
		end: Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 1),
	};
}

export function capPeriod(period: "day" | "month", resetsAt: number): { start: number; end: number } {
	if (period === "day") return { start: resetsAt - DAY, end: resetsAt };
	const start = new Date(resetsAt);
	start.setUTCMonth(start.getUTCMonth() - 1);
	return { start: start.getTime(), end: resetsAt };
}

export function around(at: number, period: "day" | "month"): string {
	const when = new Date(at).toLocaleString(
		undefined,
		period === "day" ? { hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric" },
	);
	return `around ${when}`;
}
