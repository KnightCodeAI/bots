import type { Routine } from "@heygofer/protocol";
import { expect, it } from "vitest";
import { routineCalendar } from "../src/routines/store.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const monday = Date.UTC(2026, 10, 30);
const routine = (fields: Partial<Routine>): Routine => ({
	id: "rt",
	botId: "b",
	name: "R",
	prompt: "p",
	triggers: [],
	grant: { actions: [], targets: [], limits: {} },
	active: true,
	color: "blue",
	...fields,
});

it("lays out each routine's runs in the span, in time order, and stops at its end date", () => {
	const runs = routineCalendar(
		[
			routine({
				id: "standup",
				triggers: [{ kind: "schedule", cron: "0 9 * * 1-5", timeZone: "UTC" }],
				endsAt: monday + 3 * DAY + 12 * HOUR,
			}),
			routine({
				id: "call",
				botId: "c",
				triggers: [{ kind: "schedule", at: monday + DAY + 19.5 * HOUR, timeZone: "America/New_York" }],
			}),
			routine({ id: "review", triggers: [{ kind: "schedule", cron: "0 18 * * 0", timeZone: "Asia/Tokyo" }] }),
			routine({ id: "paused", active: false, triggers: [{ kind: "schedule", cron: "0 * * * *", timeZone: "UTC" }] }),
			routine({ id: "mail", triggers: [{ kind: "email" }] }),
		],
		monday,
		monday + 7 * DAY,
	);
	const at = (day: number, hour: number) => monday + day * DAY + hour * HOUR;
	expect(runs).toEqual([
		{ routineId: "standup", botId: "b", at: at(0, 9) },
		{ routineId: "standup", botId: "b", at: at(1, 9) },
		{ routineId: "call", botId: "c", at: at(1, 19.5) },
		{ routineId: "standup", botId: "b", at: at(2, 9) },
		{ routineId: "standup", botId: "b", at: at(3, 9) },
		{ routineId: "review", botId: "b", at: at(6, 9) },
	]);
	expect(routineCalendar([routines("0 0 * * *")], monday, monday + DAY).map((run) => run.at)).toEqual([monday]);
});

const routines = (cron: string) => routine({ triggers: [{ kind: "schedule", cron, timeZone: "UTC" }] });

it("returns at most a thousand runs, however often a routine fires", () => {
	expect(routineCalendar([routines("* * * * *")], monday, monday + 7 * DAY)).toHaveLength(1_000);
});
