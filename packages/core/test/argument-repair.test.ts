// Tool arguments in a shape the schema would refuse or misread are repaired to what they plainly mean, then validated
// by the engine as before; anything whose meaning is not plain is left for the schema to refuse.
import { validateToolArguments } from "@knightcode/ai";
import { arr, bool, obj, opt, str } from "@knightcode/schema";
import { describe, expect, it } from "vitest";
import { repairToolArguments } from "../src/agent/argument-repair.ts";

const search = obj({
	queries: arr(str()),
	max_results: opt(str()),
	fresh: opt(bool()),
	filter: opt(obj({ site: opt(str()) })),
});
const withMode = { type: "object", properties: { mode: { type: "string", enum: ["Fast", "Thorough"] } } };

const validated = (schema: unknown, args: unknown) =>
	validateToolArguments(
		{ name: "search", description: "", parameters: schema } as never,
		{
			type: "toolCall",
			id: "c1",
			name: "search",
			arguments: (repairToolArguments(schema, args)?.args ?? args) as Record<string, unknown>,
		} as never,
	);

describe("argument repair", () => {
	it("reads a list sent as a JSON string as the list, where the engine alone would wrap the string whole", () => {
		const sent = { queries: '["flights to Lisbon", "hotels in Porto"]' };
		expect(repairToolArguments(search, sent)).toEqual({
			args: { queries: ["flights to Lisbon", "hotels in Porto"] },
			repairs: ["queries: a JSON string read as a list"],
		});
		expect(validated(search, sent)).toEqual({ queries: ["flights to Lisbon", "hotels in Porto"] });
	});

	it("takes camelCase for snake_case, a yes/no as text, an object as a JSON string, and an enum in the wrong case", () => {
		const sent = { queries: ["x"], maxResults: "5", fresh: "TRUE", filter: '{"site": "example.com"}' };
		const repaired = repairToolArguments(search, sent)!;
		expect(repaired.args).toEqual({ queries: ["x"], max_results: "5", fresh: true, filter: { site: "example.com" } });
		expect(repaired.repairs).toEqual([
			"maxResults: read as max_results",
			'fresh: "TRUE" read as true',
			"filter: a JSON string read as an object",
		]);
		expect(repairToolArguments(withMode, { mode: "thorough" })?.args).toEqual({ mode: "Thorough" });
	});

	it("leaves alone what is already right, and what has no plain meaning", () => {
		expect(repairToolArguments(search, { queries: ["a"] })).toEqual({ args: { queries: ["a"] }, repairs: [] });
		// A string where text goes stays text, even when it looks like JSON.
		const note = obj({ text: str() });
		expect(repairToolArguments(note, { text: "[1, 2]" })?.args).toEqual({ text: "[1, 2]" });
		// Not JSON at all: left for the schema.
		expect(repairToolArguments(search, { queries: "[not json" })?.args).toEqual({ queries: "[not json" });
		expect(repairToolArguments(withMode, { mode: "quick" })?.args).toEqual({ mode: "quick" });
		// The whole arguments as a JSON string.
		expect(repairToolArguments(search, '{"queries": ["b"]}')?.args).toEqual({ queries: ["b"] });
		expect(repairToolArguments(search, "not an object")).toBeUndefined();
	});
});
