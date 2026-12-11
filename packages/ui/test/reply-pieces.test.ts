import { lexer, type Tokens } from "marked";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown, numericColumns } from "../src/shared/rich/Markdown.tsx";
import { emojiOnly, splitReply, splitTables } from "../src/shared/rich/reply-pieces.ts";

const TABLE = "| Plan | Price |\n| --- | --- |\n| Team | $29 |";

describe("a reply's pieces", () => {
	it("keeps a reply without a table or card as one piece of text", () => {
		expect(splitReply("Done. The PR is merged.\n\n- one\n- two")).toEqual([
			{ text: "Done. The PR is merged.\n\n- one\n- two" },
		]);
	});

	it("shows each short paragraph of a plain reply as its own bubble", () => {
		expect(splitReply("Brightline.\n\nSame scope, $900 less, and they can start Monday.")).toEqual([
			{ text: "Brightline." },
			{ text: "Same scope, $900 less, and they can start Monday." },
		]);
	});

	it("takes each table out of the prose, in order", () => {
		expect(splitReply(`Two plans fit:\n\n${TABLE}\n\nTeam is the better deal.`)).toEqual([
			{ text: "Two plans fit:" },
			{ table: TABLE },
			{ text: "Team is the better deal." },
		]);
		expect(splitReply(TABLE)).toEqual([{ table: TABLE }]);
	});

	it("never takes a table out of a code fence, and needs a delimiter row", () => {
		const fenced = "```md\n| a | b |\n| - | - |\n```";
		expect(splitTables(fenced)).toEqual([{ text: fenced }]);
		const tilde = "~~~~\n| a | b |\n| - | - |\n~~~\nstill fenced\n~~~~";
		expect(splitTables(tilde)).toEqual([{ text: tilde }]);
		expect(splitTables("| not a table |\nplain line")).toEqual([{ text: "| not a table |\nplain line" }]);
	});

	it("cuts at answer cards and at tables together", () => {
		const card = '```card\n{"kind":"facts","title":"Booking","facts":[{"label":"When","value":"Fri"}]}\n```';
		const pieces = splitReply(`Booked.\n\n${card}\n\n${TABLE}`);
		expect(pieces.map((piece) => Object.keys(piece)[0])).toEqual(["text", "card", "table"]);
	});
});

describe("emoji-only messages", () => {
	it("are one to three emoji and nothing else", () => {
		expect(emojiOnly("👍")).toBe(true);
		expect(emojiOnly("👍🎉 ❤️")).toBe(true);
		expect(emojiOnly("👍🏽")).toBe(true);
		expect(emojiOnly("👨‍👩‍👧")).toBe(true);
		expect(emojiOnly("🇮🇳")).toBe(true);
		expect(emojiOnly("👍👍👍👍")).toBe(false);
		expect(emojiOnly("ok 👍")).toBe(false);
		expect(emojiOnly("123")).toBe(false);
		expect(emojiOnly("")).toBe(false);
	});
});

describe("a table", () => {
	it("lines up columns of figures on the right", () => {
		const table = lexer(
			"| Plan | Price | Change | Note |\n| - | - | - | - |\n| A | $12.50 | -3% | x |\n| B | 1,204 | +4% | 9 |",
		)[0] as Tokens.Table;
		expect(numericColumns(table)).toEqual([false, true, true, false]);
	});

	it("draws as a card with its copy buttons named beside it", () => {
		const html = renderToStaticMarkup(createElement(Markdown, { text: TABLE }));
		expect(html).toContain('class="kb-table__card"');
		expect(html).toContain('aria-label="Copy as Markdown"');
		expect(html).toContain('aria-label="Copy as CSV"');
	});
});

it("draws each bubble of a reply in its own box", () => {
	expect(splitReply("Done\n---\nMoved it to 4pm\n\n| a | b |\n|---|---|\n| 1 | 2 |")).toEqual([
		{ text: "Done" },
		{ text: "Moved it to 4pm" },
		{ table: "| a | b |\n|---|---|\n| 1 | 2 |" },
	]);
});
