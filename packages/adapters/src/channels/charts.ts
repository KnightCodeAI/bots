import { answerCardsAsText } from "@heygofer/protocol";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import {
	chartCodes,
	chartSvg,
	chartText,
	chartTitle,
	escapeXml,
	extractCharts,
	type MeasureText,
	type OutboundImage,
} from "@heygofer/core/channels";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import type { ChartSpec } from "@heygofer/protocol";
import { type Shaper, shaperFor } from "./shaped-text.ts";

const CHARTS_MAX = 6;
const FONTS: ({ family: string; shaped?: boolean } & ({ css: string[] } | { ttf: string }))[] = [
	{ family: "Libre Franklin", css: ["@fontsource/libre-franklin/400.css", "@fontsource/libre-franklin/600.css"] },
	{ family: "Noto Sans", css: ["@fontsource/noto-sans/400.css"] },
	{ family: "Noto Sans Arabic", ttf: "@expo-google-fonts/noto-sans-arabic/400Regular/NotoSansArabic_400Regular.ttf" },
	{
		family: "Noto Sans Devanagari",
		ttf: "@expo-google-fonts/noto-sans-devanagari/400Regular/NotoSansDevanagari_400Regular.ttf",
		shaped: true,
	},
	{ family: "Noto Sans SC", css: ["@fontsource/noto-sans-sc/400.css"] },
	{ family: "Noto Sans KR", css: ["@fontsource/noto-sans-kr/400.css"] },
];
const UNSHAPED: [number, number][] = [
	[0x0900, 0x0dff],
	[0x1cd0, 0x1cff],
	[0xa8e0, 0xa8ff],
];

interface Face {
	family: string;
	file: string;
	ranges: [number, number][];
	shaped?: boolean;
}

const resolve = createRequire(import.meta.url).resolve;
let ready: Promise<Face[]> | undefined;
const bytes = new Map<string, Promise<Uint8Array>>();
const shapers = new Map<string, Promise<Shaper>>();

const range = (part: string): [number, number] => {
	const [low, high = low] = part.trim().replace(/^U\+/i, "").split("-");
	return [parseInt(low!, 16), parseInt(high!, 16)];
};

export function cmapRanges(font: Uint8Array): [number, number][] {
	const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
	const tag = (at: number) => String.fromCharCode(...font.subarray(at, at + 4));
	let cmap = 0;
	for (let i = 0; i < view.getUint16(4); i++) if (tag(12 + i * 16) === "cmap") cmap = view.getUint32(20 + i * 16);
	for (let i = 0; cmap && i < view.getUint16(cmap + 2); i++) {
		const table = cmap + view.getUint32(cmap + 8 + i * 8);
		if (view.getUint16(table) !== 12) continue;
		return Array.from({ length: view.getUint32(table + 12) }, (_, group): [number, number] => [
			view.getUint32(table + 16 + group * 12),
			view.getUint32(table + 20 + group * 12),
		]);
	}
	return [];
}

async function readFaces(): Promise<Face[]> {
	const faces: Face[] = [];
	for (const font of FONTS) {
		if ("ttf" in font) {
			const file = resolve(font.ttf);
			faces.push({
				family: font.family,
				file,
				ranges: cmapRanges(await fontBytes(file)),
				...(font.shaped ? { shaped: true } : {}),
			});
			continue;
		}
		for (const sheet of font.css) {
			const css = resolve(sheet);
			for (const block of (await readFile(css, "utf8")).split("@font-face").slice(1)) {
				const file = /url\(\.\/(files\/[^)]+\.woff2)\)/.exec(block)?.[1];
				const ranges = /unicode-range:\s*([^;]+);/.exec(block)?.[1];
				if (file && ranges)
					faces.push({ family: font.family, file: join(dirname(css), file), ranges: ranges.split(",").map(range) });
			}
		}
	}
	return faces;
}

function fontBytes(file: string): Promise<Uint8Array> {
	let read = bytes.get(file);
	if (!read) bytes.set(file, (read = readFile(file).then((data) => new Uint8Array(data))));
	return read;
}

const load = () =>
	(ready ??= (async () => {
		await initWasm(await readFile(resolve("@resvg/resvg-wasm/index_bg.wasm")));
		return readFaces();
	})());

const within = (ranges: [number, number][], code: number) => ranges.some(([low, high]) => code >= low && code <= high);
const covers = (face: Face, code: number) => (face.shaped || !within(UNSHAPED, code)) && within(face.ranges, code);

interface ChartFont {
	fontBuffers: Uint8Array[];
	defaultFontFamily: string;
	sansSerifFamily: string;
	shaper?: Shaper;
}

function shaper(file: string): Promise<Shaper> {
	let made = shapers.get(file);
	if (!made) {
		made = shaperFor(file);
		shapers.set(file, made);
		made.catch(() => shapers.delete(file));
	}
	return made;
}

async function chartFont(spec: ChartSpec): Promise<ChartFont | undefined> {
	const faces = await load();
	const codes = chartCodes(spec);
	for (const { family } of FONTS) {
		const own = faces.filter((face) => face.family === family);
		if (!codes.every((code) => own.some((face) => covers(face, code)))) continue;
		const used = own.filter((face) => codes.some((code) => covers(face, code)));
		return {
			fontBuffers: await Promise.all(used.map((face) => fontBytes(face.file))),
			defaultFontFamily: family,
			sansSerifFamily: family,
			...(used[0]?.shaped ? { shaper: await shaper(used[0].file) } : {}),
		};
	}
	return undefined;
}

const measurer =
	(font: ChartFont): MeasureText =>
	(text, fontSize) => {
		if (font.shaper) return font.shaper.width(text, fontSize);
		const probe = new Resvg(
			`<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1" font-family="${escapeXml(font.defaultFontFamily)}"><text font-size="${fontSize}">${escapeXml(text)}</text></svg>`,
			{ font },
		);
		try {
			return probe.getBBox()?.width ?? 0;
		} finally {
			probe.free();
		}
	};

export async function textWidth(spec: ChartSpec): Promise<MeasureText | undefined> {
	const font = await chartFont(spec);
	return font && measurer(font);
}

export async function chartPng(spec: ChartSpec): Promise<Uint8Array | undefined> {
	const font = await chartFont(spec);
	if (!font) return undefined;
	const svg = chartSvg(spec, measurer(font), font.defaultFontFamily);
	const resvg = new Resvg(font.shaper ? font.shaper.outline(svg) : svg, {
		font: font.shaper ? { ...font, fontBuffers: [] } : font,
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
		if (images.length < CHARTS_MAX)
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
