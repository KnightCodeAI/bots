import { answerCardsAsText } from "@bots/protocol";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import {
	chartSvg,
	chartText,
	chartTitle,
	drawable,
	escapeXml,
	extractCharts,
	type OutboundImage,
} from "@bots/core/channels";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import type { ChartSpec } from "@bots/protocol";

const CHARTS_MAX = 6;
const FONTS = ["latin-400", "latin-600", "latin-ext-400", "cyrillic-400"].map(
	(face) => `@fontsource/libre-franklin/files/libre-franklin-${face}-normal.woff2`,
);

const resolve = createRequire(import.meta.url).resolve;
let ready: Promise<Uint8Array[]> | undefined;

const load = () =>
	(ready ??= (async () => {
		await initWasm(await readFile(resolve("@resvg/resvg-wasm/index_bg.wasm")));
		return Promise.all(FONTS.map(async (font) => new Uint8Array(await readFile(resolve(font)))));
	})());

const fontOptions = (fontBuffers: Uint8Array[]) => ({
	fontBuffers,
	defaultFontFamily: "Libre Franklin",
	sansSerifFamily: "Libre Franklin",
});

export async function textWidth(): Promise<(text: string, fontSize: number) => number> {
	const font = fontOptions(await load());
	return (text, fontSize) => {
		const probe = new Resvg(
			`<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1" font-family="Libre Franklin"><text font-size="${fontSize}">${escapeXml(text)}</text></svg>`,
			{ font },
		);
		try {
			return probe.getBBox()?.width ?? 0;
		} finally {
			probe.free();
		}
	};
}

export async function chartPng(spec: ChartSpec): Promise<Uint8Array> {
	const font = fontOptions(await load());
	const measure = await textWidth();
	const resvg = new Resvg(chartSvg(spec, measure), {
		font,
		fitTo: { mode: "zoom", value: 2 },
	});
	try {
		const image = resvg.render();
		try {
			return image.asPng();
		} finally {
			image.free();
		}
	} finally {
		resvg.free();
	}
}

export async function replyWithCharts(reply: string, named = true): Promise<{ text: string; images: OutboundImage[] }> {
	const text = answerCardsAsText(reply);
	const marks: string[] = [];
	const found = extractCharts(text, (index) => (marks[index] = `\u0000chart${index}\u0000`));
	const images: OutboundImage[] = [];
	let out = found.text;
	for (const [index, spec] of found.charts.entries()) {
		let png: Uint8Array | undefined;
		if (images.length < CHARTS_MAX && drawable(spec))
			png = await chartPng(spec).catch((error: unknown) => {
				console.error("chart", error);
				return undefined;
			});
		if (png)
			images.push({ name: `chart-${images.length + 1}.png`, png, alt: chartTitle(spec), fallback: chartText(spec) });
		out = out.replace(marks[index]!, png ? (named ? `[Chart: ${chartTitle(spec)}]` : "") : chartText(spec));
	}
	return { text: named ? out : out.replace(/\n{3,}/g, "\n\n").trim(), images };
}
