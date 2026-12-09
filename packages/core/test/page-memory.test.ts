// After a compaction the bot no longer holds the page it read, so its next browser step shows the whole page instead of
// a list of changes to refs it cannot see.
import { expect, it } from "vitest";
import type { BrowserRequest, ComputerAccess } from "../src/computers/browser-tools.ts";
import { compactionKey, forgetPageOf, rememberingComputer } from "../src/computers/page-memory.ts";

function fakeComputer(asked: BrowserRequest[]): ComputerAccess {
	return {
		browser: async (request: BrowserRequest) => {
			asked.push(request);
			return request.action === "snapshot"
				? { url: "https://shop.example.com/cart", snapshot: '[1] button "Pay"\n[2] link "Back"' }
				: {
						url: "https://shop.example.com/cart",
						snapshot: "Changes on the page (+ new, - gone):\n+ Added to cart",
						pointer: { x: 4, y: 5 },
					};
		},
	} as unknown as ComputerAccess;
}

it("shows the whole page once after a compaction, keeping what the step did, then changes again", async () => {
	const asked: BrowserRequest[] = [];
	const computer = rememberingComputer(fakeComputer(asked), "bot-a");
	expect((await computer.browser({ action: "act", ref: "3", do: "click" })).snapshot).toMatch(/^Changes on the page/);
	forgetPageOf("bot-a");
	const after = await computer.browser({ action: "act", ref: "3", do: "click" });
	expect(after.snapshot).toBe('[1] button "Pay"\n[2] link "Back"');
	expect(after.pointer).toEqual({ x: 4, y: 5 });
	expect((await computer.browser({ action: "act", ref: "3", do: "click" })).snapshot).toMatch(/^Changes on the page/);
	expect(asked.map((request) => request.action)).toEqual(["act", "act", "snapshot", "act"]);
});

it("knows a compaction by the summary a request opens with", () => {
	const summary = {
		role: "user",
		content:
			"The conversation history before this point was compacted into the following summary:\n\n<summary>\nA</summary>",
	};
	expect(compactionKey([{ role: "system", content: "x" }, summary, { role: "user", content: "hi" }])).toContain(
		"<summary>",
	);
	expect(compactionKey([{ role: "user", content: "hi" }, summary])).toBeUndefined();
});
