const FENCE_LIKE = /[~～∼˜](?:[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]*[~～∼˜]){2,}/gu;
const END_LIKE = /\(end of outside text from/gi;

export function fenceSafe(text: string): string {
	return text.replace(FENCE_LIKE, "~ ~ ~").replace(END_LIKE, "(quoted: end of outside text from");
}
