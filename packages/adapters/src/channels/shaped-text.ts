import { readFile } from "node:fs/promises";

export interface Shaper {
	width(text: string, fontSize: number): number;
	outline(svg: string): string;
}

interface Glyph {
	path: string;
	x: number;
	y: number;
}

const XML: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" };
const unescapeXml = (text: string) => text.replace(/&(?:amp|lt|gt|quot|apos);/g, (entity) => XML[entity]!);
const round = (value: number) => Math.round(value * 100) / 100;

export async function shaperFor(file: string): Promise<Shaper> {
	const { Blob, Buffer, Face, Font, shape } = await import("harfbuzzjs");
	const font = new Font(new Face(new Blob(await readFile(file))));
	const upem = font.face.upem;
	const glyphs = (text: string): { glyphs: Glyph[]; advance: number } => {
		const buffer = new Buffer();
		buffer.addText(text);
		buffer.guessSegmentProperties();
		shape(font, buffer);
		const positions = buffer.getGlyphPositions();
		let pen = 0;
		const out = buffer.getGlyphInfos().map((info, index) => {
			const at = positions[index]!;
			const glyph = { path: font.glyphToPath(info.codepoint), x: pen + at.xOffset, y: at.yOffset };
			pen += at.xAdvance;
			return glyph;
		});
		return { glyphs: out, advance: pen };
	};
	return {
		width: (text, fontSize) => (glyphs(text).advance * fontSize) / upem,
		outline: (svg) =>
			svg.replace(/<text ([^>]*)>([^<]*)<\/text>/g, (_, attributes: string, content: string) => {
				const attribute = (name: string) => new RegExp(`(?:^| )${name}="([^"]*)"`).exec(attributes)?.[1];
				const size = Number(attribute("font-size") ?? 16);
				const scale = size / upem;
				const shaped = glyphs(unescapeXml(content));
				const anchor = attribute("text-anchor");
				const shift = anchor === "middle" ? shaped.advance / 2 : anchor === "end" ? shaped.advance : 0;
				const left = Number(attribute("x") ?? 0) - shift * scale;
				const baseline = Number(attribute("y") ?? 0);
				const paths = shaped.glyphs
					.filter((glyph) => glyph.path)
					.map(
						(glyph) =>
							`<path transform="translate(${round(left + glyph.x * scale)} ${round(baseline - glyph.y * scale)}) scale(${round(scale * 1e4) / 1e4} ${-round(scale * 1e4) / 1e4})" d="${glyph.path}"/>`,
					);
				return `<g fill="${attribute("fill") ?? "#000"}">${paths.join("")}</g>`;
			}),
	};
}
