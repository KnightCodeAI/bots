import { expect, it } from "vitest";
import { type SleepClock, sleepUntil } from "../src/runs/runner.ts";

function fakeClock() {
	let now = 1_000;
	const timers: { fire: () => void; ms: number; cleared: boolean }[] = [];
	const clock: SleepClock = {
		now: () => now,
		set: (fire, ms) => {
			const timer = { fire, ms, cleared: false };
			timers.push(timer);
			return timer;
		},
		clear: (timer) => void ((timer as { cleared: boolean }).cleared = true),
	};
	return { clock, timers, setNow: (at: number) => void (now = at) };
}

it("arms again when its timer fires before the sleep ends, and resumes once it has", () => {
	const { clock, timers, setNow } = fakeClock();
	let resumed = 0;
	sleepUntil(5_000, () => resumed++, clock);
	expect(timers[0]!.ms).toBe(4_000);
	setNow(4_996);
	timers[0]!.fire();
	expect(resumed).toBe(0);
	expect(timers[1]!.ms).toBe(4);
	setNow(5_000);
	timers[1]!.fire();
	expect(resumed).toBe(1);
});

it("cancels the pending timer, the re-armed one included", () => {
	const { clock, timers, setNow } = fakeClock();
	const cancel = sleepUntil(5_000, () => undefined, clock);
	setNow(4_990);
	timers[0]!.fire();
	cancel();
	expect(timers[1]!.cleared).toBe(true);
});
