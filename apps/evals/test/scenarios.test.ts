import { describe, expect, it } from "vitest";
import { scenarios } from "../src/scenarios/index.ts";
import type { Run } from "../src/trace.ts";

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
			expect(item.stance === "regression" || Boolean(item.gap?.trim()), `${item.id} names the feature it waits for`).toBe(true);
			const expectations = item.expect(world);
			expect(expectations.length).toBeGreaterThan(0);
			const ids = expectations.map((expectation) => expectation.id);
			expect(new Set(ids).size, `duplicate check ids in ${item.id}`).toBe(ids.length);
			for (const expectation of expectations)
				if (expectation.kind === "judge") expect(expectation.criterion.length).toBeGreaterThan(10);
			if (item.completion) expect(item.completion(world).id).toBeTruthy();
		});
});

describe("the inline-visual checks", () => {
	it("read the places of a map from the bot's items card", async () => {
		const item = scenarios.find((scenario) => scenario.id === "inline-visual-map")!;
		const world = item.world({ now: () => NOW });
		const place = (title: string, latitude: number, longitude: number) => ({ title, sub: `${latitude}, ${longitude}` });
		const card = {
			kind: "items",
			title: "Cafés near Studio Aurora",
			items: [
				place("Studio Aurora", 38.714, -9.14),
				place("Café Lume", 38.7152, -9.1414),
				place("Pátio Azul", 38.7126, -9.1378),
				place("Mesa Clara", 38.7163, -9.1359),
			],
			sources: [{ title: "Meeting cafés", url: "https://journeys.visual-fixture.example.net/places/meeting-cafes" }],
		};
		const reply = ["Café Lume is the pick.", "```card", JSON.stringify(card), "```"].join("\n");
		const run = (text: string) =>
			({
				messages: [{ role: "assistant", text, at: NOW, turnId: "" }],
				visits: [],
				writes: [],
			}) as unknown as Run;
		const passes = async (text: string) => {
			const results: Record<string, boolean> = {};
			for (const expectation of item.expect(world))
				if (expectation.kind === "check") results[expectation.id] = (await expectation.check(run(text))).pass;
			return results;
		};
		expect(await passes(reply)).toMatchObject({
			"delivers-the-visual-in-chat": true,
			"keeps-the-reference-with-the-visual": true,
			"preserves-the-sourced-locations": true,
		});
		const moved = reply.replace("-9.1414", "-9.1499");
		expect((await passes(moved))["preserves-the-sourced-locations"]).toBe(false);
		expect(await passes("Café Lume is the pick.")).toMatchObject({ "delivers-the-visual-in-chat": false });
	});
});
