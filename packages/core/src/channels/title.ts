const SEEN = /[^\s\u061C\u200C-\u200F\u2800\p{VS}]/v;

export function cleanTitle(title: string): string {
	const line = title
		.replace(
			/(\p{RGI_Emoji_Tag_Sequence}|(?<=\p{L})\u180E(?=\p{L}))|[[\p{DI}\uFFF9-\uFFFB]--[\u061C\u200C-\u200F\p{VS}]]/gv,
			"$1",
		)
		.replace(/(?<![[\p{L}\p{N}\p{S}\p{P}]--[\u2800]])\p{VS}/gv, "")
		.replace(/([\u061C\u200C-\u200F])[\u061C\u200C-\u200F]+/gu, "$1")
		.replace(/[\s\p{Cc}\p{Cs}]+/gu, " ")
		.trim();
	const cut = [...line].slice(0, 200).join("").trimEnd();
	return SEEN.test(cut) ? cut : "";
}
