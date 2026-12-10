import { browserOutput, outputText } from "@bots/core/computers";
import { expect, it } from "vitest";
import { pageAction, type Send, STALE_REF } from "../../apps/computer/bridge/page.ts";

function fakePage() {
	const page = {
		loaderId: "load-1",
		connected: new Set([11, 12]),
		passwords: new Set<number>(),
		nodes: [{ id: 11, role: "button", name: "Save" }],
		sent: [] as string[],
	};
	const send = (async (method: string, params: object = {}) => {
		const args = params as {
			backendNodeId?: number;
			objectId?: string;
			expression?: string;
			functionDeclaration?: string;
		};
		page.sent.push(method);
		switch (method) {
			case "Page.getFrameTree":
				return { frameTree: { frame: { loaderId: page.loaderId } } };
			case "Accessibility.getFullAXTree":
				return {
					nodes: page.nodes.map((node) => ({
						role: { value: node.role },
						name: { value: node.name },
						backendDOMNodeId: node.id,
					})),
				};
			case "Runtime.evaluate":
				return {
					result: {
						value: args.expression?.includes("location.href") ? JSON.stringify(["https://shop.example/", "Shop"]) : "",
					},
				};
			case "DOM.resolveNode":
				if (!page.connected.has(args.backendNodeId!) && args.backendNodeId !== 11)
					throw new Error("No node with given id found");
				return { object: { objectId: String(args.backendNodeId) } };
			case "Runtime.callFunctionOn":
				return {
					result: {
						value: args.functionDeclaration?.includes("'password'")
							? page.passwords.has(Number(args.objectId))
							: page.connected.has(Number(args.objectId)),
					},
				};
			default:
				return {};
		}
	}) as Send;
	return { page, send };
}

it("acts on a ref that is still on the page", async () => {
	const { page, send } = fakePage();
	await pageAction(send, "bot_live", { action: "snapshot" });
	const result = await pageAction(send, "bot_live", { action: "act", ref: "11", do: "type", text: "hello" });
	expect(result).toEqual({ url: "https://shop.example/", title: "Shop" });
	expect(page.sent).toContain("Input.insertText");
});

it("says when it typed into a password field, and never returns what it typed", async () => {
	const { page, send } = fakePage();
	page.passwords.add(11);
	await pageAction(send, "bot_password", { action: "snapshot" });
	const result = await pageAction(send, "bot_password", { action: "act", ref: "11", do: "type", text: "hunter2" });
	expect(result).toEqual({ url: "https://shop.example/", title: "Shop", typedPassword: true });
});

it("refuses a ref whose element was replaced, and returns the page as it is now", async () => {
	const { page, send } = fakePage();
	await pageAction(send, "bot_replaced", { action: "snapshot" });
	page.connected.delete(11);
	page.nodes = [{ id: 12, role: "button", name: "Replacement" }];
	const result = await pageAction(send, "bot_replaced", { action: "act", ref: "11", do: "type", text: "hello" });
	expect(result).toMatchObject({ error: STALE_REF, snapshot: 'Elements:\n[12] button "Replacement"' });
	expect(page.sent).not.toContain("Input.insertText");
	const shown = browserOutput(result as { error: string; snapshot: string });
	expect(shown.isError).toBe(true);
	expect(outputText(shown)).toBe(
		`${STALE_REF}\n\nURL: https://shop.example/\nTitle: Shop\nElements:\n[12] button "Replacement"`,
	);
});

it("refuses a ref from the page before, even when the new page has an element with that number", async () => {
	const { page, send } = fakePage();
	await pageAction(send, "bot_left", { action: "snapshot" });
	page.loaderId = "load-2";
	const result = await pageAction(send, "bot_left", { action: "fill", ref: "11", secret: "hunter2" });
	expect(result).toMatchObject({ error: STALE_REF });
	expect(page.sent).not.toContain("Input.insertText");
	expect(await pageAction(send, "bot_left", { action: "act", ref: "11", do: "type", text: "ok" })).not.toHaveProperty(
		"error",
	);
});

it("refuses a ref Chrome no longer knows", async () => {
	const { send } = fakePage();
	expect(await pageAction(send, "bot_gone", { action: "act", ref: "404", do: "click" })).toMatchObject({
		error: STALE_REF,
	});
});
