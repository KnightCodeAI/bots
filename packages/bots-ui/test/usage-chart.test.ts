// The usage card's sums: the 14 days ending today, the last week against the one before, and round guide steps.
import { describe, expect, it } from "vitest";
import { guideStep, lastDays, weekChange } from "../src/usage/UsageChart.tsx";

const row = (day: string, costUsd: number, runs = 1) => ({
	botId: "b",
	model: { provider: "p", modelId: "m" },
	runs,
	inputTokens: 0,
	outputTokens: 0,
	costUsd,
	day,
});

describe("usage chart", () => {
	it("adds up each of the last 14 days, with days of no use at zero", () => {
		const now = Date.UTC(2026, 11, 8, 10);
		const days = lastDays([row("2026-12-08", 1.5), row("2026-12-08", 0.5, 2), row("2026-11-20", 9)], now);
		expect(days).toHaveLength(14);
		expect(days[0]!.day).toBe("2026-11-25");
		expect(days.at(-1)).toEqual({ day: "2026-12-08", cost: 2, runs: 3 });
		expect(days.reduce((sum, day) => sum + day.cost, 0)).toBe(2);
	});

	it("compares the last week with the one before, and says nothing with no week before", () => {
		const week = (cost: number) => Array.from({ length: 7 }, () => ({ cost }));
		expect(weekChange([...week(1), ...week(2)])).toBe(100);
		expect(weekChange([...week(2), ...week(1)])).toBe(-50);
		expect(weekChange([...week(0), ...week(3)])).toBeUndefined();
	});

	it("picks round guide steps with the top guide just above the most", () => {
		expect(guideStep(6.1)).toBe(2);
		expect(guideStep(0.3)).toBe(0.1);
		expect(guideStep(0)).toBe(1);
	});
});
