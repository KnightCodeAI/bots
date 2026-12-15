import type { Trigger } from "@heygofer/protocol";

const DAY_NAMES = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];

const EVENT_WORDS: Record<string, string> = {
	github: "When GitHub events arrive",
	slack: "When Slack messages arrive",
	email: "When email arrives",
	composio: "When an app event arrives",
	webhook: "When its webhook is called",
	watch: "When something it watches changes",
};

function clock(hour: number, minute: number): string {
	return new Date(2000, 0, 1, hour, minute).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function weekdays(field: string): string | undefined {
	if (field === "1-5") return "Weekdays";
	if (field === "0,6" || field === "6,0" || field === "6-7" || field === "6,7") return "Weekends";
	if (!/^[0-7](,[0-7])*$/.test(field)) return undefined;
	const days = [...new Set(field.split(",").map((day) => Number(day) % 7))].sort(
		(a, b) => ((a + 6) % 7) - ((b + 6) % 7),
	);
	const names = days.map((day) => DAY_NAMES[day]!);
	return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

const ordinal = (n: number) =>
	`${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

export function cronWords(cron: string): string | undefined {
	const fields = cron.trim().split(/\s+/);
	if (fields.length !== 5) return undefined;
	const [minute, hour, dayOfMonth, month, dayOfWeek] = fields as [string, string, string, string, string];
	if (fields.every((field) => field === "*")) return "Every minute";
	const every = /^\*\/(\d+)$/.exec(minute);
	if (every && hour === "*" && dayOfMonth === "*" && month === "*" && dayOfWeek === "*")
		return Number(every[1]) === 1 ? "Every minute" : `Every ${Number(every[1])} minutes`;
	if (!/^\d+$/.test(minute) || month !== "*") return undefined;
	const m = Number(minute);
	if (hour === "*" && dayOfMonth === "*" && dayOfWeek === "*")
		return m === 0 ? "Every hour" : `Every hour at :${String(m).padStart(2, "0")}`;
	const hours = /^\*\/(\d+)$/.exec(hour);
	if (hours && dayOfMonth === "*" && dayOfWeek === "*") {
		const n = Number(hours[1]);
		const past = m === 0 ? "" : `, at :${String(m).padStart(2, "0")}`;
		return n === 1 ? `Every hour${past}` : `Every ${n} hours${past}`;
	}
	if (!/^\d+$/.test(hour)) return undefined;
	const at = clock(Number(hour), m);
	if (dayOfMonth === "*" && dayOfWeek === "*") return `Every day at ${at}`;
	if (dayOfMonth === "*") {
		const days = weekdays(dayOfWeek);
		return days ? `${days} at ${at}` : undefined;
	}
	if (/^\d+$/.test(dayOfMonth) && dayOfWeek === "*") return `Monthly on the ${ordinal(Number(dayOfMonth))} at ${at}`;
	return undefined;
}

export function triggerWords(trigger: Trigger, deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone): string {
	if (trigger.kind !== "schedule") return EVENT_WORDS[trigger.kind] ?? "When an event arrives";
	const zone = trigger.timeZone && trigger.timeZone !== deviceZone ? ` (${trigger.timeZone})` : "";
	if (!trigger.cron && trigger.at !== undefined)
		return `Once, ${new Date(trigger.at).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`;
	const words = trigger.cron ? cronWords(trigger.cron) : undefined;
	return words ? `${words}${zone}` : `Custom schedule: ${trigger.cron ?? "none"}${zone}`;
}
