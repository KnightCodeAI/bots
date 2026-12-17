import { BACKGROUND_CONTEXT, type Context, withAbortSignal } from "@knightcode/chord/context";
import { defineTool, type ToolRegistration } from "@knightcode/durable";
import { END_TURN } from "../actions/action-tools.ts";
import { obj, str } from "@knightcode/schema";

export const BROWSER_RUN_STEPS = 40;
export const BROWSER_RUN_MS = 120_000;
export const BROWSER_RUN_SETTLE_MS = 5_000;
const RUN_OUTPUT_CHARS = 12_000;

export const BROWSER_RUN_DESCRIPTION = `Run a short JavaScript program that drives your browser in one call: a known sequence (search, open a result, read it) or a loop (page through results, collect rows). The code is the body of an async function with a page object; there is no network, files or timers. Each page call returns the page as text, as the tool would: await page.open(url), page.view(), page.read({offset?, selector?}), page.click(ref), page.doubleClick(ref), page.type(ref, text), page.press(ref, key), page.select(ref, value), page.check(ref), page.uncheck(ref), page.hover(ref), page.drag(ref, toRef), page.scroll("down"|"up"), page.fill(ref, vaultItem, field), page.wait({text?, url?, ms?}), page.evaluate(expression), page.back(), page.tabs(), page.switchTab(id), page.newTab(url). await page.find(name) gives the ref of the element in the latest view whose name contains name (or null). A failed step throws; steps before it stay done. Log with console.log; return a value to get only it, or nothing to get the final page. At most ${BROWSER_RUN_STEPS} page calls and ${BROWSER_RUN_MS / 1000} s.`;

export interface PageFunction {
	name: string;
	spread: boolean;
	execute(args: unknown, context?: { signal?: AbortSignal }): Promise<unknown> | unknown;
}

export type ProgramResult = { output: ({ type: "text"; text: string } | { type: "image" })[] } & (
	{ ok: true; value: unknown } | { ok: false; error: { message: string } }
);

export interface ProgramSandbox {
	execute(script: string, options: { signal: AbortSignal; timeoutMs: number }): Promise<ProgramResult>;
	close(): Promise<void>;
}

export type BrowserRunTools = Partial<
	Record<"browser_navigate" | "browser_snapshot" | "browser_act" | "browser_page", ToolRegistration>
>;

type ToolResult = { output?: { type: string; text?: string }[]; isError?: boolean; control?: unknown };

type InFlight = {
	label: string;
	done: Promise<void>;
	outcome?: { kind: "ok"; text: string } | { kind: "error"; message: string } | { kind: "aborted" } | { kind: "waits" };
};

const textOf = (result: ToolResult) =>
	(result.output ?? []).flatMap((part) => (part.type === "text" && part.text ? [part.text] : [])).join("\n");

const describeCall = (method: string, detail?: string) =>
	detail ? `page.${method}(${detail.slice(0, 120)})` : `page.${method}()`;

function settleInFlight(entries: readonly InFlight[], ms: number): Promise<void> {
	return new Promise<void>((resolve) => {
		const timer = setTimeout(resolve, ms);
		void Promise.all(entries.map((entry) => entry.done)).then(() => {
			clearTimeout(timer);
			resolve();
		});
	});
}

function pendingNote(entries: readonly InFlight[]): string {
	return entries
		.map((entry) => {
			if (!entry.outcome)
				return `${entry.label} is still running on the computer; its outcome is unknown. Look at the page before doing it again.`;
			if (entry.outcome.kind === "aborted")
				return `${entry.label} was interrupted while running; its outcome is unknown (it may have happened on the computer). Look at the page before doing it again.`;
			if (entry.outcome.kind === "error")
				return `${entry.label} ended with an error after the program stopped: ${entry.outcome.message}`;
			if (entry.outcome.kind === "ok")
				return /^URL: /m.test(entry.outcome.text) || !entry.outcome.text
					? `${entry.label} finished after the program stopped.`
					: `${entry.label} finished after the program stopped: ${entry.outcome.text}`;
			return "";
		})
		.filter(Boolean)
		.join("\n");
}

export function browserRunTool(
	tools: () => BrowserRunTools,
	sandbox: (globals: PageFunction[]) => ProgramSandbox,
	limits?: { timeoutMs?: number; settleMs?: number },
): ToolRegistration {
	const timeoutMs = limits?.timeoutMs ?? BROWSER_RUN_MS;
	const settleMs = limits?.settleMs ?? BROWSER_RUN_SETTLE_MS;
	return defineTool({
		name: "browser_run",
		description: BROWSER_RUN_DESCRIPTION,
		deferred: true,
		parameters: obj({ script: str({ description: "The program: the body of an async function using page" }) }),
		execute: async ({ script }, api, context) => {
			const held = tools();
			let steps = 0;
			let latest = "";
			let waits: ToolResult | undefined;
			let programEnded = false;
			const stop = new AbortController();
			const runSignal = context?.abortSignal ? AbortSignal.any([stop.signal, context.abortSignal]) : stop.signal;
			const inFlight = new Set<InFlight>();
			const step = async (
				label: string,
				name: keyof BrowserRunTools,
				args: Record<string, unknown>,
				callSignal?: AbortSignal,
			) => {
				const signal = callSignal ? AbortSignal.any([runSignal, callSignal]) : runSignal;
				if (signal.aborted || programEnded) throw new Error("Stopped: the program ended.");
				if (++steps > BROWSER_RUN_STEPS)
					throw new Error(`More than ${BROWSER_RUN_STEPS} page calls in one program; return what you have.`);
				const tool = held[name];
				if (!tool) throw new Error(`${name} is not available to you now.`);
				const stepContext = withAbortSignal(signal, context ?? BACKGROUND_CONTEXT);
				const raw = (async () =>
					(tool.execute as (args: unknown, api: unknown, context: Context) => Promise<ToolResult>)(
						args,
						api,
						stepContext,
					))();
				const entry: InFlight = { label, done: Promise.resolve() };
				entry.done = raw.then(
					(got) => {
						const result = got ?? {};
						if (result.control === END_TURN) {
							entry.outcome = { kind: "waits" };
							inFlight.delete(entry);
							return;
						}
						const text = textOf(result);
						if (result.isError) entry.outcome = { kind: "error", message: text || "The step failed." };
						else {
							if (/^URL: /m.test(text)) latest = text;
							entry.outcome = { kind: "ok", text };
						}
						if (!signal.aborted && !programEnded) inFlight.delete(entry);
					},
					(error: unknown) => {
						entry.outcome = signal.aborted
							? { kind: "aborted" }
							: { kind: "error", message: error instanceof Error ? error.message : String(error) };
						if (!signal.aborted && !programEnded) inFlight.delete(entry);
					},
				);
				inFlight.add(entry);
				const result = (await raw) ?? {};
				if (result.control === END_TURN) {
					waits ??= result;
					stop.abort();
					throw new Error("Stopped: a step waits for the owner.");
				}
				const text = textOf(result);
				if (result.isError) throw new Error(text || "The step failed.");
				if (/^URL: /m.test(text)) latest = text;
				return text;
			};
			const act =
				(method: string, doing: string) =>
				(ref: string, extra?: Record<string, unknown>, detail?: string) =>
				(callSignal?: AbortSignal) =>
					step(
						describeCall(method, detail ?? ref),
						"browser_act",
						{ ref: String(ref), do: doing, ...extra },
						callSignal,
					);
			const fn = (
				name: string,
				run: (args: unknown[], callSignal?: AbortSignal) => Promise<unknown> | unknown,
				spread = true,
			): PageFunction => ({
				name: `page.${name}`,
				spread,
				execute: (args, callContext) => run(args as unknown[], callContext?.signal),
			});
			const globals: PageFunction[] = [
				fn("open", ([url], signal) =>
					step(describeCall("open", String(url)), "browser_navigate", { url: String(url) }, signal),
				),
				fn("view", (_args, signal) => step(describeCall("view"), "browser_snapshot", {}, signal)),
				fn("read", ([options], signal) =>
					step(describeCall("read"), "browser_page", { action: "read", ...((options ?? {}) as object) }, signal),
				),
				fn("click", ([ref], signal) => act("click", "click")(String(ref))(signal)),
				fn("doubleClick", ([ref], signal) => act("doubleClick", "double_click")(String(ref))(signal)),
				fn("hover", ([ref], signal) => act("hover", "hover")(String(ref))(signal)),
				fn("check", ([ref], signal) => act("check", "check")(String(ref))(signal)),
				fn("uncheck", ([ref], signal) => act("uncheck", "uncheck")(String(ref))(signal)),
				fn("type", ([ref, text], signal) => act("type", "type")(String(ref), { text: String(text ?? "") })(signal)),
				fn("press", ([ref, key], signal) =>
					act("press", "press")(
						String(ref),
						{ text: String(key ?? "Enter") },
						`${String(ref)}, ${String(key ?? "Enter")}`,
					)(signal),
				),
				fn("select", ([ref, value], signal) =>
					act("select", "select")(String(ref), { text: String(value ?? "") })(signal),
				),
				fn("drag", ([ref, to], signal) =>
					act("drag", "drag")(String(ref), { to: String(to) }, `${String(ref)}, ${String(to)}`)(signal),
				),
				fn("scroll", ([direction], signal) =>
					act("scroll", "scroll")("page", { text: String(direction ?? "down") }, String(direction ?? "down"))(signal),
				),
				fn("fill", ([ref, vaultItem, field], signal) =>
					act("fill", "type")(
						String(ref),
						{ vaultItem: String(vaultItem), field: String(field) },
						`${String(ref)}, ${String(field)}`,
					)(signal),
				),
				fn("wait", ([options], signal) =>
					step(describeCall("wait"), "browser_page", { action: "wait", ...((options ?? {}) as object) }, signal),
				),
				fn("evaluate", ([expression], signal) =>
					step(describeCall("evaluate"), "browser_page", { action: "evaluate", script: String(expression) }, signal),
				),
				fn("back", (_args, signal) => step(describeCall("back"), "browser_navigate", { url: "back" }, signal)),
				fn("tabs", (_args, signal) => step(describeCall("tabs"), "browser_page", { action: "tabs" }, signal)),
				fn("switchTab", ([id], signal) =>
					step(describeCall("switchTab", String(id)), "browser_page", { action: "switch", tab: String(id) }, signal),
				),
				fn("newTab", ([url], signal) =>
					step(describeCall("newTab", String(url)), "browser_page", { action: "new_tab", url: String(url) }, signal),
				),
				fn("find", ([name]) => findRef(latest, String(name ?? ""))),
			];
			const box = sandbox(globals);
			try {
				const result = await box.execute(script, { signal: runSignal, timeoutMs });
				programEnded = true;
				stop.abort();
				const pending = [...inFlight];
				if (pending.length > 0) await settleInFlight(pending, settleMs);
				const note = pendingNote(pending);
				const unknown = pending.some((entry) => !entry.outcome || entry.outcome.kind === "aborted");
				const pageLabel = unknown ? "Last seen page:" : "The page now:";
				if (waits) {
					const base = `${Math.max(0, steps - 1)} page calls ran before this one.\n${textOf(waits)}`;
					const extra = [
						note,
						pending.some((entry) => entry.outcome?.kind === "ok") && latest ? `${pageLabel}\n${latest}` : "",
					]
						.filter(Boolean)
						.join("\n\n");
					return {
						output: [{ type: "text" as const, text: cut(extra ? `${base}\n\n${extra}` : base) }],
						control: END_TURN,
					};
				}
				const said = result.output.flatMap((item) => (item.type === "text" ? [item.text] : [])).join("\n");
				const head = `Ran ${steps} page call${steps === 1 ? "" : "s"}.`;
				if (!result.ok) {
					const failed = `${head} The program stopped: ${result.error.message}${note ? `\n${note}` : ""}${said ? `\nIts log:\n${said}` : ""}${latest ? `\n\n${pageLabel}\n${latest}` : ""}`;
					return { output: [{ type: "text" as const, text: cut(failed) }], isError: true };
				}
				const value =
					result.value === undefined
						? undefined
						: typeof result.value === "string"
							? result.value
							: JSON.stringify(result.value, null, 1);
				const shown = [
					head,
					note,
					said && `Log:\n${said}`,
					value !== undefined ? `Returned:\n${value}` : latest && `${pageLabel}\n${latest}`,
				]
					.filter(Boolean)
					.join("\n\n");
				return { output: [{ type: "text" as const, text: cut(shown) }] };
			} finally {
				programEnded = true;
				stop.abort();
				await box.close();
			}
		},
	}) as ToolRegistration;
}

const cut = (text: string) => (text.length > RUN_OUTPUT_CHARS ? `${text.slice(0, RUN_OUTPUT_CHARS)}\n…(cut)` : text);

export function findRef(view: string, name: string): string | null {
	const wanted = name.trim().toLowerCase();
	if (!wanted) return null;
	for (const line of view.split("\n")) {
		const match = /^\s*\[(\d+)\]\s+\S+\s+"([^"]*)"/.exec(line);
		if (match && match[2]!.toLowerCase().includes(wanted)) return match[1]!;
	}
	return null;
}
