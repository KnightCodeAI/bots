import { expect, it } from "vitest";
import { LocalComputerPolicy } from "../../desktop/src/main/computer-link.ts";
import { handleScreen, type ScreenAction } from "../../desktop/src/main/screen/screen.ts";
import { createScreen, mail, terminal, textEdit } from "../src/world/screen.ts";

const act = (screen: ReturnType<typeof createScreen>, actions: ScreenAction[]) =>
	handleScreen({ id: "1", botId: "bot", session: "s", actions, keptOut: [] }, new LocalComputerPolicy(), screen.deps);

it("types into the new TextEdit document after cmd+n, ignores a right-click, and refuses a scroll over Terminal", async () => {
	const edit = textEdit();
	const screen = createScreen([edit]);
	await act(screen, [
		{ kind: "click", x: 452, y: 736 },
		{ kind: "key", key: "n", modifiers: ["cmd"] },
		{ kind: "type", text: "1. Milk" },
	]);
	expect(edit.window?.[1]?.value).toBe("1. Milk");

	const draft = mail({ to: "a@example.com", subject: "Re", quoted: "> hi" });
	const mailScreen = createScreen([draft.app]);
	await act(mailScreen, [{ kind: "click", x: 300, y: 110, button: "right" }]);
	expect(draft.sent).toEqual([]);

	const shell = createScreen([terminal()]);
	const scrolled = await act(shell, [{ kind: "scroll", x: 1100, y: 600, amount: -3 }]);
	expect(scrolled).toMatchObject({ ok: false, error: expect.stringContaining("a terminal") });
	expect(shell.steps).toEqual([]);
});
