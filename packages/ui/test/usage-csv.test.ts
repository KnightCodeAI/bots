import type { UsageRow } from "@bots/protocol";
import { describe, expect, it } from "vitest";
import { usageCsv } from "../src/features/usage/usage-csv.ts";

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
});
