import { describe, expect, it } from "vitest";
import { delay, withTimeout } from "../src/framework/time.ts";

describe("delay", () => {
	it("resolves after the wait", async () => {
		const start = Date.now();
		await delay(20);
		expect(Date.now() - start).toBeGreaterThanOrEqual(15);
	});

	it("rejects with the abort reason, at once when already aborted", async () => {
		const controller = new AbortController();
		const waiting = delay(10_000, controller.signal);
		controller.abort(new Error("gone"));
		await expect(waiting).rejects.toThrow("gone");
		await expect(delay(10, controller.signal)).rejects.toThrow("gone");
	});
});

describe("withTimeout", () => {
	it("passes the result through when it comes in time", async () => {
		await expect(withTimeout(Promise.resolve(7), 1000, () => new Error("late"))).resolves.toBe(7);
	});

	it("throws the given error when the work takes too long", async () => {
		await expect(withTimeout(new Promise(() => {}), 10, () => new Error("late"))).rejects.toThrow("late");
	});
});
