import type { ScreenRequest, ScreenResult } from "@heygofer/core/desktop";
import { expect, it } from "vitest";
import { myScreenTools } from "../src/bots/my-screen.ts";

type Tool = {
	name: string;
	execute(args: unknown): Promise<{ output: { type: string; text?: string; data?: string }[]; isError?: boolean }>;
};
const toolsWith = (answer: (input: Omit<ScreenRequest, "botId">) => ScreenResult, lists?: string[][]) => {
	const asked: Omit<ScreenRequest, "botId">[] = [];
	const [look, act] = myScreenTools(
		async (input) => {
			asked.push(input);
			return answer(input);
		},
		async () => lists?.shift() ?? [],
	) as unknown as Tool[];
	return { look: look!, act: act!, asked };
};
const shot: ScreenResult = { ok: true, screen: "2880x1800", shown: "1366x854", image: "QUJD" };

it("asks the desktop app for the screen and shows the picture with its size and the controls in front", async () => {
	const { look, act, asked } = toolsWith((input) =>
		input.actions.length ? shot : { ...shot, tree: 'button "Save" at 40,20' },
	);
	expect((await look.execute({})).output).toEqual([
		{
			type: "text",
			text: 'The owner\'s screen (2880x1800), shown at 1366x854; give positions in these pixels.\nControls in the window in front:\nbutton "Save" at 40,20',
		},
		{ type: "image", data: "QUJD", mimeType: "image/jpeg" },
	]);
	const steps = [
		{ kind: "click", x: 1, y: 2 },
		{ kind: "key", key: "s", modifiers: ["cmd"] },
	];
	expect((await act.execute({ actions: steps })).output[0]).toEqual({
		type: "text",
		text: "The owner's screen (2880x1800), shown at 1366x854; give positions in these pixels.",
	});
	expect(asked.map((input) => input.actions)).toEqual([[], steps]);
	expect(new Set(asked.map((input) => input.session)).size).toBe(1);
});

it("sends the apps the owner keeps bots out of, read again for every call", async () => {
	const { look, act, asked } = toolsWith(() => shot, [["slack"], ["slack", "my app.v2+"]]);
	await look.execute({});
	await act.execute({ actions: [{ kind: "click", x: 1, y: 2 }] });
	expect(asked.map((input) => input.keptOut)).toEqual([["slack"], ["slack", "my app.v2+"]]);
});

it("says what the desktop app said when a step stops or the screen cannot be used", async () => {
	const stop = "a terminal (Terminal) would get this step, and bots do not act there. Ask the owner to do it.";
	const { act } = toolsWith(() => ({ ok: false, error: stop }));
	expect(await act.execute({ actions: [{ kind: "type", text: "ls" }] })).toEqual({
		isError: true,
		output: [{ type: "text", text: stop }],
	});
	expect(await act.execute({ actions: [] })).toMatchObject({
		isError: true,
		output: [{ text: "Give 1 to 20 steps." }],
	});
});
