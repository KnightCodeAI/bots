import { readFile } from "node:fs/promises";

export interface Shaper {
	width(text: string, fontSize: number): number;
	outline(svg: string): string;
}

interface Glyph {
	id: number;
	x: number;
	y: number;
}

const XML: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" };
const SCRIPT_RUNS = /\p{Script_Extensions=Devanagari}+|\P{Script_Extensions=Devanagari}+/gu;
const round = (value: number) => Math.round(value * 100) / 100;

export async function shaperFor(file: string): Promise<Shaper> {
	const { Blob, Buffer, Face, Font, shape } = await import("harfbuzzjs");
	const font = new Font(new Face(new Blob(await readFile(file))));
	const upem = font.face.upem;
	const glyphs = (text: string): { glyphs: Glyph[]; advance: number } => {
		const out: Glyph[] = [];
		let pen = 0;
		for (const run of text.match(SCRIPT_RUNS) ?? []) {
			const buffer = new Buffer();
			buffer.addText(run);
			buffer.guessSegmentProperties();
			shape(font, buffer);
			const positions = buffer.getGlyphPositions();
			for (const [index, info] of buffer.getGlyphInfos().entries()) {
				const at = positions[index]!;
				out.push({ id: info.codepoint, x: pen + at.xOffset, y: at.yOffset });
				pen += at.xAdvance;
			}
		}
		return { glyphs: out, advance: pen };
	};
	return {
		width: (text, fontSize) => (glyphs(text).advance * fontSize) / upem,
		outline: (svg) =>
			svg.replace(/<text ([^>]*)>([^<]*)<\/text>/g, (_, attributes: string, content: string) => {
				const attribute = (name: string) => new RegExp(`(?:^| )${name}="([^"]*)"`).exec(attributes)?.[1];
				const size = Number(attribute("font-size") ?? 16);
				const scale = size / upem;
				const shaped = glyphs(content.replace(/&(?:amp|lt|gt|quot|apos);/g, (entity) => XML[entity]!));
				const anchor = attribute("text-anchor");
				const shift = anchor === "middle" ? shaped.advance / 2 : anchor === "end" ? shaped.advance : 0;
				const left = Number(attribute("x") ?? 0) - shift * scale;
				const baseline = Number(attribute("y") ?? 0);
				const paths = shaped.glyphs.flatMap((glyph) => {
					const path = font.glyphToPath(glyph.id);
					return path
						? [
								`<path transform="translate(${round(left + glyph.x * scale)} ${round(baseline - glyph.y * scale)}) scale(${round(scale * 1e4) / 1e4} ${-round(scale * 1e4) / 1e4})" d="${path}"/>`,
							]
						: [];
				});
				return `<g fill="${attribute("fill") ?? "#000"}">${paths.join("")}</g>`;
			}),
	};
}
