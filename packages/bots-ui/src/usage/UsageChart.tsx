// The last 14 days of model use at a glance, above the detail: what the bots' models cost each day (the providers'
// own figures, paid to them), with the runs and the total. After dusk bot's usage chart
// (https://github.com/DuskBotAI/duskbot), used with its maintainer's permission.
import type { UsageRow } from "@knightcode/bots-protocol";
import { Chart } from "../chat/rich/Chart.tsx";
import { SettingsSection } from "../settings/parts.tsx";

const DAYS = 14;
const DAY_MS = 86_400_000;

/** The 14 days ending today (as the rows name days, "YYYY-MM-DD"), each with its spend and runs. */
export function lastDays(rows: readonly UsageRow[], now = Date.now()): { day: string; cost: number; runs: number }[] {
	const byDay = new Map<string, { cost: number; runs: number }>();
	for (const row of rows) {
		const kept = byDay.get(row.day) ?? { cost: 0, runs: 0 };
		byDay.set(row.day, { cost: kept.cost + row.costUsd, runs: kept.runs + row.runs });
	}
	return Array.from({ length: DAYS }, (_, index) => {
		const day = new Date(now - (DAYS - 1 - index) * DAY_MS).toISOString().slice(0, 10);
		return { day, ...(byDay.get(day) ?? { cost: 0, runs: 0 }) };
	});
}

const dateOf = (day: string) =>
	new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
/** Each bar's label: the day of the month alone, so fourteen fit side by side. */
const label = (day: string) => String(Number(day.slice(8, 10)));

export function UsageChart({ rows }: { rows: readonly UsageRow[] }) {
	const days = lastDays(rows);
	const total = days.reduce((sum, day) => sum + day.cost, 0);
	const runs = days.reduce((sum, day) => sum + day.runs, 0);
	return (
		<SettingsSection
			title="Last 14 days"
			hint={`$${total.toFixed(2)} on models across ${runs} ${runs === 1 ? "run" : "runs"}, as the providers report it.`}
		>
			<div className="kb-usage-chart" data-ref="usage-chart">
				<Chart
					spec={{
						kind: "bar",
						title: `Model spend per day ($), ${dateOf(days[0]!.day)} to ${dateOf(days.at(-1)!.day)}`,
						labels: days.map((day) => label(day.day)),
						series: [{ name: "Spend", values: days.map((day) => Math.round(day.cost * 100) / 100) }],
					}}
				/>
			</div>
		</SettingsSection>
	);
}
