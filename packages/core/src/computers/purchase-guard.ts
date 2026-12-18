import { defineTool, type ToolRegistration } from "@knightcode/durable";
import type { Sql } from "@heygofer/ports";
import { num, obj, opt, str } from "@knightcode/schema";
import { END_TURN, type Gate, gateMessage } from "../actions/action-tools.ts";
import type { BrowserRequest, BrowserResult, DesktopRequest, DesktopResult } from "./browser-tools.ts";
import {
	asksForMoney,
	type Control,
	finishes,
	hostOfPage,
	isCheckout,
	isLastStep,
	isOrdered,
	type Page,
	purchaseScope,
} from "./purchase-words.ts";

export const PURCHASE_PASS_MS = 10 * 60_000;
export const PURCHASE_ACTION = "browser.purchase";
export const PURCHASE_SPENT_KEY = "purchase_spent_at";

const PRESSES = new Set(["click", "double_click", "check", "uncheck", "drag"]);
const ACTIVATING_KEY = /^(?:\s*|enter|return|numpadenter|kp_enter|space(?:bar)?)$/i;
const SUBMITTING_KEY = /^(?:[\r\n]*|enter|return|numpadenter|kp_enter)$/i;
const SAME_SPOT = 10;

type Held = { taken: string; as: "purchase" | "unclear" };

export interface PurchaseGuardPorts {
	read(ref: string): Promise<BrowserResult>;
	point(x: number, y: number): Promise<BrowserResult>;
	confirmed(scope: string, as: Held["as"]): Promise<boolean>;
	spent(): Promise<void>;
}

const refusal = ({ taken }: Held) =>
	`Not done: ${taken} looks like the last step of a purchase, which needs the owner's confirmation first. If it is, call confirm_purchase from this page with the site, what is being bought and the final total the page shows, shipping and tax included; once the owner confirms, take this step again within 10 minutes. If it is not a purchase, look for another control on the page that does the same. Never look for another way to finish a purchase.`;

const clicking = (control: Control | undefined, page: Page): Held | undefined => {
	const as = finishes(control, page);
	if (!as) return undefined;
	const where = isLastStep(control?.name ?? "") ? "" : " on a checkout page";
	return { taken: control?.name ? `clicking "${control.name}"${where}` : "clicking a control on a checkout page", as };
};

export class PurchaseGuard {
	private last: Page = {};
	private asked: Held["as"] = "purchase";
	private paying: Page | undefined;
	private readonly ports: PurchaseGuardPorts;

	constructor(ports: PurchaseGuardPorts) {
		this.ports = ports;
	}

	async browser(request: BrowserRequest): Promise<BrowserResult | undefined> {
		if (request.action === "dialog") return request.accept ? this.dialog() : undefined;
		if (request.action === "evaluate") {
			const page = await this.look("page");
			if (page.error) return page;
			return this.hold(
				isCheckout(page) ? { taken: "running a script on a checkout page", as: "purchase" } : undefined,
				page,
			);
		}
		if (request.action !== "act") return undefined;
		const key = request.do === "press" ? (request.text ?? "Enter") : undefined;
		if (key === undefined ? !PRESSES.has(request.do) : !ACTIVATING_KEY.test(key)) return undefined;
		const page = await this.look(request.ref);
		if (page.error) return page;
		const held = clicking(page.element, page);
		if (held || key === undefined || !SUBMITTING_KEY.test(key) || !isCheckout(page)) return this.hold(held, page);
		return this.hold({ taken: "pressing Enter on a checkout page", as: "purchase" }, page);
	}

	async desktop(request: DesktopRequest): Promise<DesktopResult | undefined> {
		const at = pressedSpot(request);
		if (at) {
			const page = await this.ports.point(at.x, at.y);
			this.saw(page);
			const here = page.url ? page : this.last;
			const held = page.error
				? isCheckout(here) || asksForMoney(page.dialog?.message ?? "")
					? ({ taken: "a desktop click on a checkout page", as: "purchase" } as const)
					: undefined
				: clicking(page.element, here);
			return this.hold(held, here);
		}
		if (!sendsKey(request)) return undefined;
		const page = await this.look("page");
		const here = page.url ? page : this.last;
		return this.hold(
			isCheckout(here) ? { taken: "pressing Enter or Space on a checkout page", as: "purchase" } : undefined,
			here,
		);
	}

	async toConfirm(): Promise<{ host: string; scope: string; as: Held["as"] } | undefined> {
		const page = await this.look("page");
		const here = page.url ? page : this.last;
		const host = hostOfPage(here);
		return host ? { host, scope: purchaseScope(here), as: this.asked } : undefined;
	}

	async settle(result: BrowserResult): Promise<void> {
		if (!result.url) return;
		const before = this.paying;
		this.saw(result);
		if (!before) return;
		const left =
			result.url !== before.url &&
			hostOfPage(before) === hostOfPage(result) &&
			isCheckout(before) &&
			!isCheckout(result);
		if (!left && !isOrdered(result)) return;
		this.paying = undefined;
		await this.ports.spent();
	}

	private saw(page: Page): void {
		if (!page.url) return;
		if (page.url !== this.last.url) this.asked = "purchase";
		this.last = { url: page.url, title: page.title, payment: page.payment };
	}

	private async look(ref: string): Promise<BrowserResult> {
		const page = await this.ports.read(ref);
		this.saw(page);
		return page;
	}

	private async dialog(): Promise<BrowserResult | undefined> {
		const { dialog } = await this.look("page");
		if (!dialog || (dialog.type !== "confirm" && dialog.type !== "prompt")) return undefined;
		const money = asksForMoney(dialog.message) || isLastStep(dialog.message);
		return this.hold(
			money || isCheckout(this.last)
				? { taken: `accepting "${dialog.message}"`, as: money ? "purchase" : "unclear" }
				: undefined,
			this.last,
		);
	}

	private async hold(held: Held | undefined, page: Page): Promise<{ error: string } | undefined> {
		if (!held) return undefined;
		if (await this.ports.confirmed(purchaseScope(page), held.as)) {
			if (held.as === "purchase") this.paying = { url: page.url, title: page.title, payment: page.payment };
			return undefined;
		}
		this.asked = held.as;
		return { error: refusal(held) };
	}
}

function pressedSpot(request: DesktopRequest): { x: number; y: number } | undefined {
	if (request.action === "click" || request.action === "double_click") return request;
	const start = request.action === "drag" ? request.points[0] : undefined;
	const end = request.action === "drag" ? request.points.at(-1) : undefined;
	if (!start || !end) return undefined;
	return Math.hypot(end.x - start.x, end.y - start.y) < SAME_SPOT ? end : undefined;
}

const sendsKey = (request: DesktopRequest) =>
	request.action === "type"
		? /[\r\n]/.test(request.text)
		: request.action === "key" && request.keys.some((key) => ACTIVATING_KEY.test(key.split("+").at(-1) ?? ""));

export function controlIn(snapshot: string, ref: string): Control | undefined {
	const lines = snapshot.split("\n");
	const elements = lines.slice(lines.lastIndexOf("Elements:") + 1);
	const found = elements.flatMap((line) => {
		const element = /^( *)\[(\d+)\]\s+(\S+)(?:\s+"(.*)")?$/.exec(line);
		return element?.[2] === ref ? [{ indent: element[1]!.length, role: element[3]!, name: element[4] ?? "" }] : [];
	});
	const own = found.filter((element) => element.indent === 0);
	const [first, ...rest] = own.length ? own : found;
	if (!first) return undefined;
	return rest.some((other) => other.name !== first.name)
		? { role: first.role, name: "" }
		: { role: first.role, name: first.name };
}

export async function purchaseConfirmed(
	sql: Pick<Sql, "query">,
	botId: string,
	scope: string,
	as: Held["as"],
	now = Date.now(),
): Promise<boolean> {
	if (!scope) return false;
	const { rows } = await sql.query<{ id: string }>(
		`SELECT id FROM actions WHERE bot_id = $1 AND intent->>'tool' = $2 AND intent->'args'->>'scope' = $3
			AND ($4 = 'unclear' OR intent->'args'->>'as' = 'purchase')
			AND approved_at > GREATEST($5, COALESCE((SELECT value::bigint FROM bot_meta WHERE bot_id = $1 AND key = $6), 0))
			LIMIT 1`,
		[botId, PURCHASE_ACTION, scope, as, now - PURCHASE_PASS_MS, PURCHASE_SPENT_KEY],
	);
	return rows.length > 0;
}

const named = (site: string) =>
	site
		.trim()
		.toLowerCase()
		.replace(/^https?:\/\//, "")
		.replace(/^www\./, "")
		.replace(/[/?#].*$/, "");

export function confirmPurchaseTool(gate: Gate, guard: Pick<PurchaseGuard, "toConfirm">): ToolRegistration {
	return defineTool({
		name: "confirm_purchase",
		description:
			"Ask the owner to confirm a purchase before its last step (Place order, Pay, Buy now, Book now), which your browser does not take without it. Ask from the page that last step is on, once it shows the final total: the confirmation counts only for that checkout. Give the site, what is being bought and the total exactly as the page shows them. Their answer comes as a message; once confirmed, take the step within 10 minutes.",
		deferred: true,
		parameters: obj({
			site: str({ description: "The shop or site, as its address shows it" }),
			item: str({ description: "What is being bought, with the quantity" }),
			total: str({ description: "The total with its currency, as the page shows it" }),
			amount: opt(num({ description: "The total as a number, when the page shows one" })),
		}),
		execute: async (args) => {
			const at = await guard.toConfirm();
			if (!at)
				return {
					output: [
						{
							type: "text" as const,
							text: "Open the page with the order's last step in your browser first, then ask.",
						},
					],
					isError: true,
				};
			const site = named(args.site) === at.host ? at.host : `${at.host} (the bot calls it "${args.site}")`;
			const result = await gate(
				{
					tool: PURCHASE_ACTION,
					title: `Place the order on ${site}: ${args.item}, ${args.total}`,
					target: at.host,
					args: {
						site: args.site,
						item: args.item,
						total: args.total,
						scope: at.scope,
						as: at.as,
						nonce: crypto.randomUUID(),
					},
				},
				{ alwaysAsk: true },
			);
			if (result.decision === "ask")
				return {
					output: [
						{
							type: "text" as const,
							text: `The owner was asked to confirm the order (approval ${result.approvalId}). End your turn; their answer comes as a message.`,
						},
					],
					control: END_TURN,
				};
			const told = gateMessage(result);
			return { output: [{ type: "text" as const, text: told.text }], isError: result.decision !== "run" };
		},
	}) as ToolRegistration;
}
