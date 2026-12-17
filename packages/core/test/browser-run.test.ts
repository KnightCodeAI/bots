import { loadQuickJSWasm } from "@knightcode/codemode";
import { InlineCodemodeSandbox } from "@knightcode/codemode/portable";
import { BACKGROUND_CONTEXT, type Context, withAbortSignal } from "@knightcode/chord/context";
import { defineTool, type ToolRegistration } from "@knightcode/durable";
import { obj, opt, str } from "@knightcode/schema";
import { describe, expect, it } from "vitest";
import { END_TURN } from "../src/actions/action-tools.ts";
import { BROWSER_RUN_STEPS, browserRunTool, findRef } from "../src/computers/browser-run.ts";
import { type BrowserRequest, computerTools } from "../src/computers/browser-tools.ts";
import { rememberingComputer } from "../src/computers/page-memory.ts";

const PAGE =
	'URL: https://shop.example/\nTitle: Shop\nElements:\n[11] searchbox "Search products"\n[12] button "Search"';

type ToolAnswer = { text: string; isError?: boolean; control?: typeof END_TURN };

function tools(
	answer: (
		name: string,
		args: Record<string, unknown>,
		signal?: AbortSignal,
	) => ToolAnswer | Promise<ToolAnswer> = () => ({ text: PAGE }),
	options?: { timeoutMs?: number; settleMs?: number },
) {
	const calls: string[] = [];
	const signals: (AbortSignal | undefined)[] = [];
	const make = (name: string): ToolRegistration =>
		defineTool({
			name,
			description: name,
			parameters: obj({ url: opt(str()), ref: opt(str()), do: opt(str()), text: opt(str()), action: opt(str()) }),
			execute: async (args, _api, context: Context | undefined) => {
				calls.push(`${name} ${JSON.stringify(args)}`);
				signals.push(context?.abortSignal);
				const { text, isError, control } = await answer(name, args as Record<string, unknown>, context?.abortSignal);
				return {
					output: [{ type: "text" as const, text }],
					...(isError ? { isError } : {}),
					...(control ? { control } : {}),
				};
			},
		}) as ToolRegistration;
	const held = {
		browser_navigate: make("browser_navigate"),
		browser_snapshot: make("browser_snapshot"),
		browser_act: make("browser_act"),
		browser_page: make("browser_page"),
	};
	const run = browserRunTool(
		() => held,
		(globals) => new InlineCodemodeSandbox({ wasm: loadQuickJSWasm(), globals }),
		options,
	);
	const execute = async (script: string, context?: Context) =>
		(await (
			run.execute as (
				args: unknown,
				...rest: unknown[]
			) => Promise<{ output: { text: string }[]; isError?: boolean; control?: unknown }>
		)({ script }, undefined, context)) ?? { output: [] };
	return { calls, signals, execute };
}

describe("browser_run", () => {
	it("runs a program's page calls through the bot's tools and gives back its value", async () => {
		const { calls, execute } = tools();
		const result = await execute(`
			await page.open("https://shop.example/");
			const box = await page.find("search products");
			await page.type(box, "lamp");
			await page.press(box, "Enter");
			console.log("searched");
			return { box, tabs: (await page.tabs()).length > 0 };
		`);
		expect(result.isError).toBeUndefined();
		expect(calls).toEqual([
			'browser_navigate {"url":"https://shop.example/"}',
			'browser_act {"ref":"11","do":"type","text":"lamp"}',
			'browser_act {"ref":"11","do":"press","text":"Enter"}',
			'browser_page {"action":"tabs"}',
		]);
		expect(result.output[0]!.text).toContain("Ran 4 page calls.");
		expect(result.output[0]!.text).toContain("searched");
		expect(result.output[0]!.text).toContain('"box": "11"');
	});

	it("ends with the page when the program returns nothing", async () => {
		const { execute } = tools();
		const result = await execute(`await page.open("https://shop.example/");`);
		expect(result.output[0]!.text).toContain("The page now:");
		expect(result.output[0]!.text).toContain("Search products");
	});

	it("throws a failed step where the program can catch it, and stops at one it does not", async () => {
		const { calls, execute } = tools((name) =>
			name === "browser_act"
				? { text: "That ref is from an older version of the page.", isError: true }
				: { text: PAGE },
		);
		const caught = await execute(`
			try { await page.click("99"); } catch (error) { return "caught: " + error.message; }
		`);
		expect(caught.output[0]!.text).toContain("caught: That ref is from an older version");
		const stopped = await execute(
			`await page.open("https://shop.example/"); await page.click("99"); await page.open("https://never.example/");`,
		);
		expect(stopped.isError).toBe(true);
		expect(stopped.output[0]!.text).toContain("The program stopped");
		expect(calls.some((call) => call.includes("never.example"))).toBe(false);
	});

	it("stops at a step that waits for the owner and ends the turn", async () => {
		const { calls, execute } = tools((name) =>
			name === "browser_navigate" && calls.length > 1
				? { text: "The owner was asked to let you keep using the computer.", control: END_TURN }
				: { text: PAGE },
		);
		const result = await execute(`
			await page.open("https://shop.example/");
			await page.open("https://shop.example/cart");
			await page.open("https://shop.example/never");
		`);
		expect(result.control).toBe(END_TURN);
		expect(result.output[0]!.text).toContain("The owner was asked");
		expect(calls.some((call) => call.includes("/never"))).toBe(false);
	});

	it("holds the step limit", async () => {
		const { calls, execute } = tools();
		const result = await execute(`for (;;) await page.view();`);
		expect(result.isError).toBe(true);
		expect(result.output[0]!.text).toContain(`More than ${BROWSER_RUN_STEPS} page calls`);
		expect(calls).toHaveLength(BROWSER_RUN_STEPS);
	});

	it("reaches nothing but its page object", async () => {
		const { execute } = tools();
		const result = await execute(`return [typeof fetch, typeof process, typeof require, typeof setTimeout].join(",");`);
		expect(result.output[0]!.text).toContain("undefined,undefined,undefined,undefined");
	});

	it("aborts a slow page call on timeout and reports its settled result when it finishes in time", async () => {
		let finish!: (answer: ToolAnswer) => void;
		const { signals, execute } = tools(
			(name) =>
				name === "browser_act"
					? new Promise<ToolAnswer>((resolve) => {
							finish = resolve;
							setTimeout(() => resolve({ text: "URL: https://shop.example/done\nTitle: Done" }), 90);
						})
					: { text: PAGE },
			{ timeoutMs: 40, settleMs: 300 },
		);
		const result = await execute(`await page.open("https://shop.example/"); await page.click("12");`);
		expect(finish).toBeDefined();
		expect(signals[1]?.aborted).toBe(true);
		expect(result.isError).toBe(true);
		expect(result.output[0]!.text).toContain("page.click(12)");
		expect(result.output[0]!.text).toContain("finished");
		expect(result.output[0]!.text).toContain("https://shop.example/done");
	});

	it("aborts a slow page call on timeout and names it as still running past the settle wait", async () => {
		let release!: () => void;
		const { signals, execute } = tools(
			(name) =>
				name === "browser_act"
					? new Promise<ToolAnswer>((resolve) => {
							release = () => resolve({ text: PAGE });
						})
					: { text: PAGE },
			{ timeoutMs: 40, settleMs: 60 },
		);
		const result = await execute(`await page.open("https://shop.example/"); await page.click("12");`);
		try {
			expect(signals[1]?.aborted).toBe(true);
			expect(result.isError).toBe(true);
			expect(result.output[0]!.text).toContain("page.click(12)");
			expect(result.output[0]!.text).toContain("still running");
			expect(result.output[0]!.text).toContain("outcome is unknown");
		} finally {
			release();
		}
	});

	it("reports an aborted in-flight call as unknown outcome instead of a clean failure", async () => {
		const { signals, execute } = tools(
			(_name, _args, signal) =>
				new Promise<ToolAnswer>((_resolve, reject) => {
					signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
				}),
			{ timeoutMs: 40, settleMs: 200 },
		);
		const result = await execute(`await page.open("https://slow.example/checkout");`);
		expect(signals[0]?.aborted).toBe(true);
		expect(result.isError).toBe(true);
		expect(result.output[0]!.text).toContain("page.open(https://slow.example/checkout)");
		expect(result.output[0]!.text).toContain("outcome is unknown");
	});

	it("aborts an in-flight call and reports its outcome when another call asks the owner", async () => {
		let release!: () => void;
		const settled = tools(
			(name) => {
				if (name === "browser_act")
					return new Promise<ToolAnswer>((resolve) =>
						setTimeout(() => resolve({ text: "URL: https://shop.example/submitted\nTitle: Submitted" }), 40),
					);
				return { text: "The owner was asked to let you keep using the computer.", control: END_TURN };
			},
			{ settleMs: 300 },
		);
		const first = await settled.execute(`
			const clicking = page.click("12");
			await page.open("https://shop.example/next");
			await clicking;
		`);
		expect(first.control).toBe(END_TURN);
		expect(settled.signals[0]?.aborted).toBe(true);
		expect(first.output[0]!.text).toContain("The owner was asked");
		expect(first.output[0]!.text).toContain("page.click(12)");
		expect(first.output[0]!.text).toContain("finished");
		expect(first.output[0]!.text).toContain("https://shop.example/submitted");

		const stuck = tools(
			(name) => {
				if (name === "browser_act")
					return new Promise<ToolAnswer>((resolve) => {
						release = () => resolve({ text: PAGE });
					});
				return { text: "The owner was asked to let you keep using the computer.", control: END_TURN };
			},
			{ settleMs: 60 },
		);
		const second = await stuck.execute(`
			const clicking = page.click("12");
			await page.open("https://shop.example/next");
			await clicking;
		`);
		try {
			expect(second.control).toBe(END_TURN);
			expect(stuck.signals[0]?.aborted).toBe(true);
			expect(second.output[0]!.text).toContain("The owner was asked");
			expect(second.output[0]!.text).toContain("page.click(12)");
			expect(second.output[0]!.text).toContain("still running");
			expect(second.output[0]!.text).toContain("outcome is unknown");
		} finally {
			release();
		}
	});

	it("aborts an unawaited page call when the script returns early and reports it", async () => {
		let release!: () => void;
		const { signals, execute } = tools(
			() =>
				new Promise<ToolAnswer>((resolve) => {
					release = () => resolve({ text: PAGE });
				}),
			{ settleMs: 60 },
		);
		const result = await execute(`page.click("12"); return "left early";`);
		try {
			expect(signals[0]?.aborted).toBe(true);
			expect(result.output[0]!.text).toContain("page.click(12)");
			expect(result.output[0]!.text).toContain("still running");
			expect(result.output[0]!.text).toContain("left early");
		} finally {
			release();
		}
	});

	it("aborts an in-flight call when the caller aborts browser_run", async () => {
		const outer = new AbortController();
		let release!: () => void;
		const { signals, execute } = tools(
			() =>
				new Promise<ToolAnswer>((resolve) => {
					release = () => resolve({ text: PAGE });
					setTimeout(() => outer.abort(new Error("run cancelled")), 25);
				}),
			{ settleMs: 60 },
		);
		const result = await execute(`await page.click("12");`, withAbortSignal(outer.signal, BACKGROUND_CONTEXT));
		try {
			expect(signals[0]?.aborted).toBe(true);
			expect(result.isError).toBe(true);
			expect(result.output[0]!.text).toContain("page.click(12)");
			expect(result.output[0]!.text).toContain("still running");
		} finally {
			release();
		}
	});

	it("wires the program abort signal through computerTools and rememberingComputer to browser and fillLogin", async () => {
		const seen: { kind: string; request?: BrowserRequest; signal: AbortSignal | undefined }[] = [];
		const list = computerTools(
			rememberingComputer(
				{
					browser: async (request, signal) => {
						seen.push({ kind: "browser", request, signal });
						if (request.action === "act")
							return new Promise((resolve) =>
								setTimeout(() => resolve({ url: "https://shop.example/after", title: "After" }), 80),
							);
						return { url: "https://shop.example/", title: "Shop", snapshot: PAGE };
					},
					desktop: async () => ({}),
					fillLogin: async (_ref, _item, _field, signal) => {
						seen.push({ kind: "fillLogin", signal });
						return { url: "https://shop.example/", title: "Shop" };
					},
					showScreen: async () => "screen.png",
				},
				"bot-signal",
			),
		);
		const byName = new Map(list.map((tool) => [tool.name, tool as ToolRegistration]));
		const run = browserRunTool(
			() => ({
				browser_navigate: byName.get("browser_navigate"),
				browser_snapshot: byName.get("browser_snapshot"),
				browser_act: byName.get("browser_act"),
				browser_page: byName.get("browser_page"),
			}),
			(globals) => new InlineCodemodeSandbox({ wasm: loadQuickJSWasm(), globals }),
			{ timeoutMs: 40, settleMs: 250 },
		);
		const result = (await (
			run.execute as (
				args: unknown,
				api: unknown,
				context: Context | undefined,
			) => Promise<{ output: { text: string }[] }>
		)(
			{
				script:
					'await page.open("https://shop.example/"); await page.fill("11", "v1", "password"); await page.tabs(); await page.click("12");',
			},
			undefined,
			undefined,
		)) as { output: { text: string }[] };
		expect(seen.every((entry) => entry.signal instanceof AbortSignal)).toBe(true);
		expect(seen.some((entry) => entry.kind === "fillLogin")).toBe(true);
		const click = seen.find((entry) => entry.request?.action === "act");
		expect(click?.signal?.aborted).toBe(true);
		expect(result.output[0]!.text).toContain("page.click(12) finished after the program stopped.");
		expect(result.output[0]!.text).toContain("https://shop.example/after");
	});
});

it("finds a ref by part of an element's name, in any case", () => {
	expect(findRef(PAGE, "SEARCH PRO")).toBe("11");
	expect(findRef(PAGE, "button")).toBeNull();
	expect(findRef(PAGE, "")).toBeNull();
});
