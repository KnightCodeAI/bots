import { describe, expect, it } from "vitest";
import { scenarios } from "../src/scenarios/index.ts";

const NOW = Date.UTC(2026, 10, 25, 9, 0);

describe("the scenarios", () => {
	it("have unique ids and a harness canary", () => {
		const ids = scenarios.map((item) => item.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(ids).toContain("harness-canary");
		expect(scenarios.length).toBeGreaterThan(130);
	});

	for (const item of scenarios)
		it(`${item.id} builds its world and its checks`, () => {
			const world = item.world({ now: () => NOW });
			expect(world).toBeTypeOf("object");
			expect(item.seconds).toBeGreaterThan(0);
			expect(item.user).toBeTypeOf("object");
			const expectations = item.expect(world);
			expect(expectations.length).toBeGreaterThan(0);
			const ids = expectations.map((expectation) => expectation.id);
			expect(new Set(ids).size, `duplicate check ids in ${item.id}`).toBe(ids.length);
			for (const expectation of expectations)
				if (expectation.kind === "judge") expect(expectation.criterion.length).toBeGreaterThan(10);
			if (item.completion) expect(item.completion(world).id).toBeTruthy();
		});
});
