// Schedules: five-field cron expressions in the routine's time zone, and one-off reminders. Runs come from the bot
// object's alarm; firings missed during an outage become one catch-up run, told it is late.

type Field = { min: number; max: number };
const FIELDS: Field[] = [
	{ min: 0, max: 59 }, // minute
	{ min: 0, max: 23 }, // hour
	{ min: 1, max: 31 }, // day of month
	{ min: 1, max: 12 }, // month
	{ min: 0, max: 7 }, // day of week (0 = Sunday; 7 also means Sunday, folded into 0 once parsed)
];
const NAMES: Record<string, number> = {
	jan: 1,
	feb: 2,
	mar: 3,
	apr: 4,
	may: 5,
	jun: 6,
	jul: 7,
	aug: 8,
	sep: 9,
	oct: 10,
	nov: 11,
	dec: 12,
	sun: 0,
	mon: 1,
	tue: 2,
	wed: 3,
	thu: 4,
	fri: 5,
	sat: 6,
};

export interface Cron {
	minute: Set<number>;
	hour: Set<number>;
	day: Set<number>;
	month: Set<number>;
	weekday: Set<number>;
	/**
	 * Both day fields restricted: standard cron fires when either matches. As in Vixie cron, a field that starts with
	 * "*" (a stepped wildcard, every second day) counts as unrestricted, so it and the other day field must both match.
	 */
	dayOr: boolean;
}

function parseField(text: string, field: Field, weekday: boolean): Set<number> {
	const values = new Set<number>();
	for (const part of text.split(",")) {
		const [range, stepText] = part.split("/");
		const step = stepText === undefined ? 1 : Number(stepText);
		if (!Number.isInteger(step) || step < 1) throw new Error(`bad step in "${text}"`);
		const value = (word: string) => {
			const named = NAMES[word.toLowerCase()];
			// Digits only: Number() also reads "", "1e1" and "0x1".
			if (named === undefined && !/^\d+$/.test(word)) throw new Error(`bad value "${word}"`);
			return named ?? Number(word);
		};
		let [from, to] = [field.min, field.max];
		if (range !== "*") {
			const [a, b] = range!.split("-");
			from = value(a!);
			to = b === undefined ? (stepText === undefined ? from : field.max) : value(b);
			// A range that ends on Sunday by name ("fri-sun") ends on 7.
			if (weekday && b !== undefined && to === 0 && from > 0) to = 7;
		}
		if (from < field.min || to > field.max || from > to) throw new Error(`"${text}" is out of range`);
		for (let n = from; n <= to; n += step) values.add(n);
	}
	// Sunday as 7, kept until here so ranges such as "5-7" (Friday to Sunday) read as written.
	if (weekday && values.delete(7)) values.add(0);
	return values;
}

/** The most days each month can have (February in a leap year). */
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function parseCron(expression: string): Cron {
	const parts = expression.trim().split(/\s+/);
	if (parts.length !== 5) throw new Error("a schedule needs five fields: minute hour day month weekday");
	const [minute, hour, day, month, weekday] = parts.map((part, i) => parseField(part, FIELDS[i]!, i === 4));
	const dayOr = !parts[2]!.startsWith("*") && !parts[4]!.startsWith("*");
	// When the day of the month must match, some month in the schedule has to have that day ("31 2" never comes).
	if (!dayOr && ![...month!].some((m) => [...day!].some((d) => d <= MONTH_DAYS[m - 1]!)))
		throw new Error(`"${expression}" never fires: no month in it has that day`);
	return { minute: minute!, hour: hour!, day: day!, month: month!, weekday: weekday!, dayOr };
}

const formats = new Map<string, Intl.DateTimeFormat>();

/** Wall-clock fields of `time` in `timeZone`. */
function wallClock(time: number, timeZone: string) {
	let format = formats.get(timeZone);
	if (!format) {
		format = new Intl.DateTimeFormat("en-US", {
			timeZone,
			hourCycle: "h23",
			year: "numeric",
			month: "numeric",
			day: "numeric",
			hour: "numeric",
			minute: "numeric",
			weekday: "short",
		});
		formats.set(timeZone, format);
	}
	const parts = format.formatToParts(new Date(time));
	const get = (type: string) => parts.find((part) => part.type === type)!.value;
	return {
		year: Number(get("year")),
		minute: Number(get("minute")),
		hour: Number(get("hour")),
		day: Number(get("day")),
		month: Number(get("month")),
		weekday: NAMES[get("weekday").toLowerCase()]!,
	};
}

type Wall = ReturnType<typeof wallClock>;

/** A wall-clock time as if it were UTC, so wall-clock minutes can be counted and stepped across days. */
const wallMs = (t: Wall) => Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute);
function wallAt(ms: number): Wall {
	const d = new Date(ms);
	return {
		year: d.getUTCFullYear(),
		minute: d.getUTCMinutes(),
		hour: d.getUTCHours(),
		day: d.getUTCDate(),
		month: d.getUTCMonth() + 1,
		weekday: d.getUTCDay(),
	};
}

function dayMatches(cron: Cron, t: Wall): boolean {
	if (!cron.month.has(t.month)) return false;
	const day = cron.day.has(t.day);
	const weekday = cron.weekday.has(t.weekday);
	return cron.dayOr ? day || weekday : day && weekday;
}

const matchesWall = (cron: Cron, t: Wall) => cron.minute.has(t.minute) && cron.hour.has(t.hour) && dayMatches(cron, t);

const MINUTE = 60_000;
/** How far ahead to look: eight years and a day, the longest gap between two 29 Februaries (2096 to 2104). */
const HORIZON = (8 * 365 + 3) * 24 * 60 * MINUTE;
const sameMinute = (a: Wall, b: Wall) =>
	a.minute === b.minute && a.hour === b.hour && a.day === b.day && a.month === b.month;

/**
 * The first firing strictly after `after`, within eight years; minute by minute in the zone, so DST is handled: a time the
 * clocks skip fires once just after the jump (a 02:30 job still runs on the spring-forward day), and a time the clocks
 * repeat fires only the first time.
 */
export function nextFire(expression: string, timeZone: string, after: number): number | undefined {
	const cron = parseCron(expression);
	let time = Math.floor(after / MINUTE) * MINUTE + MINUTE;
	const limit = after + HORIZON;
	for (; time <= limit; time += MINUTE) {
		const t = wallClock(time, timeZone);
		const before = wallClock(time - MINUTE, timeZone);
		// Wall-clock minutes since the previous minute: 1 normally, more when the clocks jumped forward (also across
		// midnight, as Chile's 24:00 -> 01:00 does), less when they went back.
		const gap = (wallMs(t) - wallMs(before)) / MINUTE;
		if (gap > 1) {
			// The clocks jumped forward: any skipped wall-clock minute that matches fires now.
			for (let skipped = 1; skipped < gap; skipped++)
				if (matchesWall(cron, wallAt(wallMs(before) + skipped * MINUTE))) return time;
		}
		// Skip days that cannot match: to three hours before the day ends, then by hours, so no shift of the clocks (an
		// hour or two) carries a jump into the next day. A yearly schedule then takes a few thousand steps, not millions.
		if (!dayMatches(cron, t)) {
			const left = (23 - t.hour) * 60 + (59 - t.minute);
			time += (left > 180 ? left - 180 : 59 - t.minute) * MINUTE;
			continue;
		}
		// Skip whole hours that cannot match, so a daily schedule takes a few hundred steps, not thousands.
		if (!cron.hour.has(t.hour)) {
			time += (59 - t.minute) * MINUTE;
			continue;
		}
		if (!cron.minute.has(t.minute)) continue;
		// The clocks went back and this wall-clock minute already happened (an hour or half an hour ago): it fired then.
		if (
			sameMinute(wallClock(time - 60 * MINUTE, timeZone), t) ||
			sameMinute(wallClock(time - 30 * MINUTE, timeZone), t)
		)
			continue;
		return time;
	}
	return undefined;
}

/** Whether a schedule fired between `from` (exclusive) and `to` (inclusive): one catch-up run covers them all. */
export function missedSince(expression: string, timeZone: string, from: number, to: number): boolean {
	const next = nextFire(expression, timeZone, from);
	return next !== undefined && next <= to;
}
