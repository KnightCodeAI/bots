import { expect, it } from "vitest";
import { abilitiesText } from "../src/agent/agent.ts";
import { chartCodes, chartSvg, chartText, extractCharts, parseChart } from "../src/channels/chart-svg.ts";

const bar = {
	kind: "bar" as const,
	title: "Sales",
	labels: ["Jan", "Feb"],
	series: [{ name: "Units", values: [3, 5] }],
};
const measured = (text: string, size: number) => text.length * size * 0.55;
const block = (spec: unknown) => `\`\`\`chart\n${JSON.stringify(spec)}\n\`\`\``;

it("reads a chart block, and leaves anything else alone", () => {
	expect(parseChart(JSON.stringify(bar))).toEqual(bar);
	expect(parseChart("not json")).toBeUndefined();
	expect(parseChart(JSON.stringify({ ...bar, kind: "radar" }))).toBeUndefined();
	expect(parseChart(JSON.stringify({ ...bar, series: [{ name: "Units", values: [1, "2"] }] }))).toBeUndefined();
	expect(
		parseChart(JSON.stringify({ ...bar, labels: Array.from({ length: 61 }, (_unused, index) => String(index)) })),
	).toBeUndefined();
	const found = extractCharts(
		`Before\n\n${block(bar)}\n\nAfter\n\n\`\`\`chart\nnope\n\`\`\`\n\n\`\`\`js\nlet a = 1;\n\`\`\``,
		(index) => `<chart ${index}>`,
	);
	expect(found.charts).toEqual([bar]);
	expect(found.text).toBe("Before\n\n<chart 0>\n\nAfter\n\n```chart\nnope\n```\n\n```js\nlet a = 1;\n```");
	expect(chartText(bar)).toBe("Sales\nJan: 3\nFeb: 5");
	expect(
		chartText({
			kind: "line",
			labels: ["Q1"],
			series: [
				{ name: "A", values: [1.234] },
				{ name: "B", values: [2] },
			],
		}),
	).toBe("A, B\nQ1: A 1.23, B 2");
});

it("names every character a chart draws, and never lets a label or the font become markup", () => {
	const drawn = String.fromCodePoint(...chartCodes({ ...bar, title: "売上", labels: ["Январь", "Jan"] }));
	for (const char of "売上ЯнварьJanUnits0123456789.: …") expect(drawn).toContain(char);
	expect(new Set(drawn).size).toBe(drawn.length);
	expect(chartSvg(bar, measured, 'Noto Sans" onload="x')).toContain('font-family="Noto Sans&quot; onload=&quot;x"');
	const svg = chartSvg({ ...bar, title: '<script>alert("x")</script>', labels: ["a&b", "c'd"] }, measured);
	expect(svg).not.toContain("<script");
	expect(svg).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
	expect(svg).toContain("a&amp;b");
	for (const kind of ["bar", "line", "area", "pie"] as const) {
		const drawn = chartSvg(
			{
				kind,
				labels: ["A", "B", "C"],
				series: [
					{ name: "One", values: [1, 2, 3] },
					{ name: "Two", values: [3, 0, 1] },
				],
			},
			measured,
		);
		expect(drawn).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="560" height="\d+"/);
		expect(drawn).not.toMatch(/NaN|undefined|Infinity/);
		expect(drawn).toContain(kind === "pie" ? "A: 1" : ">One<");
	}
	expect(chartSvg({ kind: "pie", labels: ["All"], series: [{ name: "x", values: [7] }] }, measured)).toContain(
		"<circle",
	);
	expect(chartSvg({ kind: "line", labels: ["Only"], series: [{ name: "x", values: [0] }] }, measured)).not.toMatch(
		/NaN|Infinity/,
	);
});

it("wraps the legend on the labels' measured widths", () => {
	const legend = (names: string[], measure: (text: string, size: number) => number) =>
		chartSvg({ kind: "line", labels: ["A"], series: names.map((name) => ({ name, values: [1] })) }, measure);
	const rows = (svg: string) =>
		new Set([...svg.matchAll(/<rect x="[\d.]+" y="(\d+)" width="10"/g)].map((m) => m[1])).size;
	const names = ["One", "Two", "Three", "Four"];
	expect(rows(legend(names, () => 40))).toBe(1);
	expect(rows(legend(names, () => 400))).toBe(4);
	const asked: [string, number][] = [];
	legend(names, (text, size) => (asked.push([text, size]), 10));
	expect(asked).toEqual(names.map((name) => [name, 12]));
});

it("tells the bot the chart block's shape, and that shape is one the app draws", () => {
	const line = abilitiesText(false)
		.split("\n")
		.find((text) => text.includes("```chart"))!;
	const json = line
		.slice(line.indexOf("{"), line.lastIndexOf("}") + 1)
		.replace('"bar"|"line"|"area"|"pie"', '"bar"')
		.replaceAll("…", "x");
	const spec = parseChart(json);
	expect(spec).toMatchObject({ kind: "bar", labels: ["x"], series: [{ name: "x", values: [1, 2] }] });
});
