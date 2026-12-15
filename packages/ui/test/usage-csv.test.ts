import type { UsageRow } from "@heygofer/protocol";
import { describe, expect, it } from "vitest";
import { routineNamer, usageCsv } from "../src/features/usage/usage-csv.ts";

describe("usage CSV", () => {
	it("writes one line per day, bot, routine and model, oldest first, with names and quoted commas", () => {
		const rows: UsageRow[] = [
			{
				day: "2026-12-02",
				botId: "b1",
				model: { provider: "openai", modelId: "gpt-5" },
				runs: 3,
				inputTokens: 900,
				outputTokens: 100,
				costUsd: 0.0123,
			},
			{
				day: "2026-12-01",
				botId: "b2",
				routineId: "r1",
				model: { provider: "anthropic", modelId: "claude" },
				runs: 1,
				inputTokens: 10,
				outputTokens: 5,
				costUsd: 0,
			},
		];
		const names: Record<string, string> = { b1: "Inbox", b2: "Scout, the second" };
		expect(
			usageCsv(
				rows,
				(id) => names[id] ?? "?",
				() => 'Morning "news"',
			),
		).toBe(
			[
				"Day,Bot,Routine,Model,Runs,Input tokens,Output tokens,Cost (USD)",
				'2026-12-01,"Scout, the second","Morning ""news""",anthropic/claude,1,10,5,0.0000',
				"2026-12-02,Inbox,,openai/gpt-5,3,900,100,0.0123",
				"",
			].join("\n"),
		);
	});

	it("keeps a name that starts like a formula from running as one in a spreadsheet", () => {
		const row: UsageRow = {
			day: "2026-12-03",
			botId: "b1",
			routineId: "r1",
			model: { provider: "openai", modelId: "gpt-5" },
			runs: 1,
			inputTokens: 1,
			outputTokens: 1,
			costUsd: 0.5,
		};
		expect(
			usageCsv(
				[row],
				() => '=HYPERLINK("http://x.example","Inbox")',
				() => "-2+3",
			).split("\n")[1],
		).toBe(`2026-12-03,"'=HYPERLINK(""http://x.example"",""Inbox"")",'-2+3,openai/gpt-5,1,1,1,0.5000`);
	});

	it("names a routine by its id while the routine list has not loaded, and calls it deleted only once it has", () => {
		expect(routineNamer(undefined)("rt_42")).toBe("rt_42");
		const named = routineNamer([{ id: "rt_1", name: "Morning brief" }]);
		expect(named("rt_1")).toBe("Morning brief");
		expect(named("rt_42")).toBe("A deleted routine");
	});
});
