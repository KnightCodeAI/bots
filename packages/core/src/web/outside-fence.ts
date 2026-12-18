const FENCE_LIKE = /[~～∼˜〜〰⁓῀](?:[\p{DI}\p{M}]*[~～∼˜〜〰⁓῀]){2,}/gu;
const END_LIKE = /\([\s\p{DI}]*end[\s\p{DI}]+of[\s\p{DI}]+outside[\s\p{DI}]+text[\s\p{DI}]+from/giu;

export function fenceSafe(text: string): string {
	return text.replace(FENCE_LIKE, "~ ~ ~").replace(END_LIKE, "(quoted: end of outside text from");
}

export function fenceSource(source: string): string {
	return fenceSafe(source).replace(/\s+/g, " ").slice(0, 200);
}
