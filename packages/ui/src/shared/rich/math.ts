import { Marked, type Token, type TokenizerExtension, type Tokens } from "marked";

export interface MathToken extends Tokens.Generic {
	type: "math";
	raw: string;
	tex: string;
	display: boolean;
}

const DISPLAY = /^(?:\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\])[ \t]*(?:\n|$)/;
const INLINE = /^(?:\$\$([^\n]+?)\$\$|\$(?=[^\s$])((?:\\.|[^\\\n$])+?)(?<=[^\s\\])\$(?!\d)|\\\(([^\n]+?)\\\))/;

const display: TokenizerExtension = {
	name: "mathDisplay",
	level: "block",
	start: (src) => src.match(/\$\$|\\\[/)?.index,
	tokenizer(src) {
		const match = DISPLAY.exec(src);
		const tex = match?.[1] ?? match?.[2];
		if (!match || !tex?.trim()) return undefined;
		return { type: "math", raw: match[0], tex: tex.trim(), display: true } satisfies MathToken;
	},
};

const inline: TokenizerExtension = {
	name: "mathInline",
	level: "inline",
	start: (src) => src.match(/\$|\\\(/)?.index,
	tokenizer(src) {
		const match = INLINE.exec(src);
		if (!match) return undefined;
		const tex = match[1] ?? match[2] ?? match[3];
		if (!tex?.trim()) return undefined;
		return { type: "math", raw: match[0], tex: tex.trim(), display: match[1] !== undefined } satisfies MathToken;
	},
};

const withMath = new Marked({ extensions: [display, inline] });

export function lexMath(text: string, options: { gfm: boolean; breaks: boolean }): Token[] {
	// Options passed to lexer replace the instance's own, which hold the extensions.
	return withMath.lexer(text, { ...withMath.defaults, ...options });
}

export const walkMath = (tokens: Token[], visit: (token: Token) => void) => withMath.walkTokens(tokens, visit);

export const mayHoldMath = (text: string) => /\$|\\\(|\\\[/.test(text);
