import { expect, it } from "vitest";
import { keyChanges, screenPage } from "../src/computers/screen-page.ts";

const BACKSPACE_FILLER = "____";

it("sends typed characters as X11 keys", () => {
	expect(keyChanges(BACKSPACE_FILLER, `${BACKSPACE_FILLER}hi`)).toEqual({ backspaces: 0, keysyms: [0x68, 0x69] });
	expect(keyChanges("", "é€😀\n")).toEqual({ backspaces: 0, keysyms: [0xe9, 0x010020ac, 0x0101f600, 0xff0d] });
});

it("sends deletions as Backspace", () => {
	expect(keyChanges(BACKSPACE_FILLER, "__")).toEqual({ backspaces: 2, keysyms: [] });
});

it("retypes a corrected word from where it first differs", () => {
	expect(keyChanges("____teh", "____the ")).toEqual({ backspaces: 2, keysyms: [0x68, 0x65, 0x20] });
});

it("puts the keyboard on the screen page, running the same logic", async () => {
	const page = await screenPage(new URL("https://bots.knightcode.dev/api/screens/abc"), "view").text();
	expect(page).toContain('<button id="keyboard" type="button" aria-label="Keyboard" aria-pressed="false" hidden>');
	expect(page).toContain('<textarea id="keys"');
	const source = /const keyChanges = (function keyChanges\([\s\S]*?\n\});?\n/.exec(page)?.[1];
	expect(source).toBe(keyChanges.toString());
	expect(source).not.toMatch(/__name|__vite|import\(/);
	const served = new Function(`return (${source});`)() as typeof keyChanges;
	expect(served(BACKSPACE_FILLER, `${BACKSPACE_FILLER}hi`)).toEqual({ backspaces: 0, keysyms: [0x68, 0x69] });
	expect(served("", "é€😀\n")).toEqual({ backspaces: 0, keysyms: [0xe9, 0x010020ac, 0x0101f600, 0xff0d] });
	expect(served(BACKSPACE_FILLER, "__")).toEqual({ backspaces: 2, keysyms: [] });
	expect(served("____teh", "____the ")).toEqual({ backspaces: 2, keysyms: [0x68, 0x65, 0x20] });
});
