import { expect, it } from "vitest";
import { nextAlarm } from "../src/runs/alarm.ts";

it("arms the earliest of heartbeat, sleep and routine deadline", () => {
	expect(nextAlarm({ active: true, at: 5_000 }, [9_000], 0, 60_000)).toBe(5_000);
	expect(nextAlarm({ active: false }, [], 0, 60_000)).toBeUndefined();
	expect(nextAlarm({ active: false, at: 5_000 }, [3_000], 0, 60_000)).toBe(3_000);
	expect(nextAlarm({ active: true, at: 90_000 }, [], 1_000, 60_000)).toBe(61_000);
});
