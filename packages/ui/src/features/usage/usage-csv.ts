import type { UsageRow } from "@heygofer/protocol";

const FORMULA_START = /^[=+\-@\t\r]/;

const cell = (value: string | number) => {
	const text = typeof value === "string" && FORMULA_START.test(value) ? `'${value}` : String(value);
	return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

export function usageCsv(
	rows: readonly UsageRow[],
	botName: (id: string) => string,
	routineName: (id: string) => string,
): string {
	const lines = [["Day", "Bot", "Routine", "Model", "Runs", "Input tokens", "Output tokens", "Cost (USD)"].join(",")];
	for (const row of [...rows].sort((a, b) => a.day.localeCompare(b.day)))
		lines.push(
			[
				row.day,
				botName(row.botId),
				row.routineId ? routineName(row.routineId) : "",
				`${row.model.provider}/${row.model.modelId}`,
				row.runs,
				row.inputTokens,
				row.outputTokens,
				row.costUsd.toFixed(4),
			]
				.map(cell)
				.join(","),
		);
	return `${lines.join("\n")}\n`;
}

export function routineNamer(routines: readonly { id: string; name: string }[] | undefined): (id: string) => string {
	if (!routines) return (id) => id;
	const names = new Map(routines.map((routine) => [routine.id, routine.name]));
	return (id) => names.get(id) ?? "A deleted routine";
}

export function downloadCsv(name: string, text: string): void {
	const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
	const link = document.createElement("a");
	link.download = name;
	link.href = url;
	link.click();
	URL.revokeObjectURL(url);
}
