// How the app writes a moment: a day, a transcript stamp, an age, a time of day, and the Library's day groups.

/** "Sun, Oct 18 8:55 AM". */
export function formatDay(at: number, timeZone?: string): string {
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone,
		weekday: "short",
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
	}).formatToParts(at);
	const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
	return `${get("weekday")}, ${get("month")} ${get("day")} ${get("hour")}:${get("minute")} ${get("dayPeriod")}`;
}

/** A transcript stamp: "Today 2:12 PM", "Yesterday 2:12 PM", otherwise the full day ("Sun, Oct 18 8:55 AM"). */
export function formatStamp(at: number, now = Date.now(), timeZone?: string): string {
	const day = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
	if (day.format(at) === day.format(now)) return `Today ${formatTime(at, timeZone)}`;
	if (day.format(at) === day.format(now - 86_400_000)) return `Yesterday ${formatTime(at, timeZone)}`;
	return formatDay(at, timeZone);
}

/** How long ago, as the Library shows it on hover: "now", "5m", "3h", "2d", "4mo", "1y". */
export function formatAge(at: number, now = Date.now()): string {
	const seconds = Math.max(0, Math.floor((now - at) / 1000));
	const day = 86_400;
	if (seconds < 60) return "now";
	if (seconds < 3_600) return `${Math.floor(seconds / 60)}m`;
	if (seconds < day) return `${Math.floor(seconds / 3_600)}h`;
	if (seconds < 30 * day) return `${Math.floor(seconds / day)}d`;
	if (seconds < 365 * day) return `${Math.floor(seconds / (30 * day))}mo`;
	return `${Math.floor(seconds / (365 * day))}y`;
}

/** The Library's day group: since local midnight, since midnight six days ago, or older. */
export function libraryGroup(at: number, now = Date.now()): "today" | "week" | "older" {
	const midnight = (daysAgo: number) => {
		const start = new Date(now);
		start.setDate(start.getDate() - daysAgo);
		return start.setHours(0, 0, 0, 0);
	};
	return at >= midnight(0) ? "today" : at >= midnight(6) ? "week" : "older";
}

/** "8:55 AM". */
export function formatTime(at: number, timeZone?: string): string {
	return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(at);
}

/** Resolves after `ms` milliseconds, or rejects with the signal's reason once `signal` aborts. */
export function delay(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) return reject(signal.reason);
		const abort = () => {
			clearTimeout(timer);
			reject(signal?.reason);
		};
		const timer = setTimeout(() => {
			signal?.removeEventListener("abort", abort);
			resolve();
		}, ms);
		signal?.addEventListener("abort", abort, { once: true });
	});
}

/** `work`'s result, or `error()` thrown if it takes longer than `ms` milliseconds. */
export function withTimeout<T>(work: Promise<T>, ms: number, error: () => Error): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<never>((_, reject) => {
		timer = setTimeout(() => reject(error()), ms);
	});
	return Promise.race([work, late]).finally(() => clearTimeout(timer));
}
