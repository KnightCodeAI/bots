// Adapted from dusk bot (https://github.com/DuskBotAI/duskbot), src/components/routines/RoutineForm.tsx and
// src/lib/routine-when.ts, used with its maintainer's permission; see THIRD-PARTY-NOTICES.md. Copyright 2026 dusk bot.
// When a routine runs, the short way: Every day, Every weekday, Every week (on a day), Every hour, Once (on a date), at a
// time; or only when the owner runs it. It edits the routine's first schedule trigger and leaves its other triggers
// alone. A schedule too unusual for the presets shows as itself and stays as it is until the owner picks another.
import type { Trigger } from "@knightcode/bots-protocol";
import { Input } from "../primitives/Input.tsx";
import { Select } from "../primitives/Select.tsx";
import { dayOf } from "./RoutineEditor.tsx";
import { triggerWords } from "./schedule-words.ts";

type Schedule = Extract<Trigger, { kind: "schedule" }>;
export type WhenPreset = "daily" | "weekdays" | "weekly" | "hourly" | "once" | "never" | "keep";

/** Where a routine's main schedule is in its triggers: its first schedule trigger, or -1. */
export const mainSchedule = (triggers: readonly Trigger[]) => triggers.findIndex((t) => t.kind === "schedule");

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const pad = (n: number) => String(n).padStart(2, "0");

/** What the picker shows for a schedule: its preset, time ("HH:MM"), weekday and date. */
export function whenOf(schedule: Schedule | undefined): {
	preset: WhenPreset;
	time: string;
	day: number;
	date: string;
} {
	const fallback = { time: "09:00", day: 1, date: dayOf(Date.now() + 86_400_000) };
	if (!schedule) return { preset: "never", ...fallback };
	if (!schedule.cron && schedule.at !== undefined) {
		const at = new Date(schedule.at);
		return {
			preset: "once",
			...fallback,
			time: `${pad(at.getHours())}:${pad(at.getMinutes())}`,
			date: dayOf(schedule.at),
		};
	}
	const fields = (schedule.cron ?? "").trim().split(/\s+/);
	const [minute, hour, dayOfMonth, month, dayOfWeek] = fields;
	const plain = fields.length === 5 && dayOfMonth === "*" && month === "*" && /^\d+$/.test(minute ?? "");
	if (plain && hour === "*" && dayOfWeek === "*" && minute === "0") return { preset: "hourly", ...fallback };
	if (!plain || !/^\d+$/.test(hour ?? "")) return { preset: "keep", ...fallback };
	const time = `${pad(Number(hour))}:${pad(Number(minute))}`;
	if (dayOfWeek === "*") return { preset: "daily", ...fallback, time };
	if (dayOfWeek === "1-5") return { preset: "weekdays", ...fallback, time };
	if (/^[0-7]$/.test(dayOfWeek ?? "")) return { preset: "weekly", ...fallback, time, day: Number(dayOfWeek) % 7 };
	return { preset: "keep", ...fallback };
}

/** The schedule a pick stands for, or undefined for "Only when you run it". */
function scheduleOf(when: ReturnType<typeof whenOf>, kept: Schedule | undefined): Schedule | undefined {
	const [hour, minute] = when.time.split(":").map(Number) as [number, number];
	const timeZone = kept?.timeZone ?? zone();
	switch (when.preset) {
		case "never":
			return undefined;
		case "keep":
			return kept;
		case "hourly":
			return { kind: "schedule", cron: "0 * * * *", timeZone };
		case "daily":
			return { kind: "schedule", cron: `${minute} ${hour} * * *`, timeZone };
		case "weekdays":
			return { kind: "schedule", cron: `${minute} ${hour} * * 1-5`, timeZone };
		case "weekly":
			return { kind: "schedule", cron: `${minute} ${hour} * * ${when.day}`, timeZone };
		case "once": {
			const [year, month, date] = when.date.split("-").map(Number) as [number, number, number];
			return { kind: "schedule", at: new Date(year, month - 1, date, hour, minute).getTime(), timeZone: zone() };
		}
	}
}

const dayName = (day: number) => new Date(2026, 0, 4 + day).toLocaleDateString(undefined, { weekday: "long" });

const PRESETS: { value: WhenPreset; label: string }[] = [
	{ value: "daily", label: "Every day" },
	{ value: "weekdays", label: "Every weekday" },
	{ value: "weekly", label: "Every week" },
	{ value: "hourly", label: "Every hour" },
	{ value: "once", label: "Once" },
	{ value: "never", label: "Only when you run it" },
];

/** The When row: a preset, then the day, date or time it needs. Changes the routine's triggers through `onChange`. */
export function WhenPicker({ triggers, onChange }: { triggers: Trigger[]; onChange: (next: Trigger[]) => void }) {
	const at = mainSchedule(triggers);
	const kept = at === -1 ? undefined : (triggers[at] as Schedule);
	const when = whenOf(kept);
	const others = triggers.filter((t) => t.kind !== "schedule").length;
	const pick = (patch: Partial<typeof when>) => {
		const schedule = scheduleOf({ ...when, ...patch }, kept);
		const next = triggers.filter((_, i) => i !== at);
		onChange(schedule ? [...triggers.slice(0, Math.max(at, 0)), schedule, ...next.slice(Math.max(at, 0))] : next);
	};
	const options = [
		...(when.preset === "keep" && kept ? [{ value: "keep" as const, label: triggerWords(kept) }] : []),
		...PRESETS.map((preset) =>
			preset.value === "never" && others > 0 ? { ...preset, label: "Only on its other triggers" } : preset,
		),
	];
	const timed = when.preset !== "never" && when.preset !== "keep" && when.preset !== "hourly";
	return (
		<div className="kb-when" role="group" aria-label="When">
			<Select
				label="When"
				value={when.preset}
				options={options}
				onValueChange={(v) => pick({ preset: v as WhenPreset })}
			/>
			{when.preset === "weekly" && (
				<Select
					label="Day"
					value={String(when.day)}
					options={[1, 2, 3, 4, 5, 6, 0].map((day) => ({ value: String(day), label: dayName(day) }))}
					onValueChange={(v) => pick({ day: Number(v) })}
				/>
			)}
			{when.preset === "once" && (
				<Input
					type="date"
					aria-label="Date"
					className="kb-when__date"
					min={dayOf(Date.now())}
					value={when.date}
					onChange={(e) => e.target.value && pick({ date: e.target.value })}
				/>
			)}
			{timed && (
				<Input
					type="time"
					aria-label="Time"
					className="kb-when__time"
					value={when.time}
					onChange={(e) => e.target.value && pick({ time: e.target.value })}
				/>
			)}
		</div>
	);
}
