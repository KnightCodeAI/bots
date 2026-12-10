import { expect, it } from "vitest";
import { bubbles, previewLine } from "../src/index.ts";

it("reads a chart block as its title, and the rest as plain words", () => {
	const reply =
		'Here you go:\n\n```chart\n{"kind":"bar","title":"Fruit sales","labels":["a"],"series":[{"name":"n","values":[1]}]}\n```\n\nApples **lead**.';
	expect(previewLine(reply)).toBe("Here you go: Chart: Fruit sales Apples lead.");
	expect(previewLine('```chart\n{"kind":"pie","labels":[],"series":[]}\n```')).toBe("Chart: untitled");
	expect(previewLine("See [the docs](https://x.test) and `code`.")).toBe("See the docs and code.");
});

it("reads a table as its cells, without the pipes and the divider row", () => {
	const table = "| URL | Title |\n|---|:---:|\n| https://example.com | Example Domain |";
	expect(previewLine(table)).toBe("URL · Title https://example.com · Example Domain");
});

it("splits a reply into bubbles at a line holding only ---, never inside a code block", () => {
	expect(bubbles("Done, it's booked\n---\nThe 9am was full so I took 10\n\n---\n")).toEqual([
		"Done, it's booked",
		"The 9am was full so I took 10",
	]);
	expect(bubbles("```yaml\n---\nkey: 1\n```")).toEqual(["```yaml\n---\nkey: 1\n```"]);
	expect(previewLine("Booked\n---\nfor 10am")).toBe("Booked for 10am");
});
