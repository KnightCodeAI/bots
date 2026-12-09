import { expect, it } from "vitest";
import { nextFire } from "../src/routines/index.ts";

it("reads cron schedules in the routine's time zone", () => {
	expect(nextFire("0 8 * * 1-5", "America/New_York", Date.UTC(2026, 0, 3, 12))).toBe(Date.UTC(2026, 0, 5, 13));
	expect(nextFire("*/15 9 * * *", "UTC", Date.UTC(2026, 0, 5, 9, 1))).toBe(Date.UTC(2026, 0, 5, 9, 15));
	expect(() => nextFire("bad", "UTC", 0)).toThrow(/five fields/);
});

it("keeps schedules on the wall clock across daylight-saving changes", () => {
	expect(nextFire("0 8 * * *", "America/New_York", Date.UTC(2026, 2, 7, 14))).toBe(Date.UTC(2026, 2, 8, 12));
	expect(nextFire("0 8 * * *", "America/New_York", Date.UTC(2026, 9, 31, 13))).toBe(Date.UTC(2026, 10, 1, 13));
	expect(nextFire("0 9 * * *", "Europe/London", Date.UTC(2026, 2, 28, 10))).toBe(Date.UTC(2026, 2, 29, 8));
	expect(nextFire("0 9 * * *", "Europe/London", Date.UTC(2026, 9, 24, 9))).toBe(Date.UTC(2026, 9, 25, 9));
	const skipped = nextFire("30 2 * * *", "America/New_York", Date.UTC(2026, 2, 8, 5));
	expect(skipped).toBeGreaterThan(Date.UTC(2026, 2, 8, 6, 59));
	expect(skipped).toBeLessThanOrEqual(Date.UTC(2026, 2, 8, 7, 30));
	const first = nextFire("30 1 * * *", "America/New_York", Date.UTC(2026, 10, 1, 4))!;
	expect(first).toBe(Date.UTC(2026, 10, 1, 5, 30));
	expect(nextFire("30 1 * * *", "America/New_York", first)).toBe(Date.UTC(2026, 10, 2, 6, 30));
});
