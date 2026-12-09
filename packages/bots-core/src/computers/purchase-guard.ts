// The last step of a purchase (Place order, Buy now, Pay, Book now) is the owner's: at every approval level, the bot's
// browser and desktop do not take it until the owner confirmed that purchase, with confirm_purchase's card or with
// buy's passkey, within the last ten minutes. A site's saved card would otherwise let a bot buy with one click.
// The guard reads the control a call names from the page as the bot last saw it (its snapshot lines). A step it cannot
// name on a checkout page (a desktop click by point, Enter, a page script that clicks or submits) counts as that step.
import { defineTool, type ToolRegistration } from "@knightcode/durable";
import type { Sql } from "@knightcode/bots-ports";
import { num, obj, opt, str } from "@knightcode/schema";
import { END_TURN, type Gate, gateMessage } from "../actions/action-tools.ts";

/** How long a confirmation lets the browser finish the purchase it covers. */
export const PURCHASE_PASS_MS = 10 * 60_000;
/** The action confirm_purchase asks the owner for. */
export const PURCHASE_ACTION = "browser.purchase";
/** The actions whose approval confirms a purchase: confirm_purchase's card, and buy's passkey. */
const CONFIRMING = [PURCHASE_ACTION, "payments.purchase"];

/** The words of a control that takes a purchase's last step. "Proceed to checkout" and "Add to cart" are not one. */
const LAST_STEP =
	/^(?:place (?:my |your |the )?order|buy(?: it)? now|pay(?: now| securely| with\b| \S*\d)?|complete (?:my |your |the )?(?:purchase|order|payment|booking|checkout)|confirm (?:and pay|& pay|(?:my |your |the )?(?:purchase|order|payment|booking))|submit (?:my |your |the )?(?:order|payment)|book now|order now|purchase(?: now)?|subscribe and pay|start (?:my |your )?(?:paid )?(?:subscription|membership)|checkout now|proceed to payment|make payment)\b/i;
/** An address or title of a page where the last step of a purchase is taken. */
const CHECKOUT_PAGE = /checkout|check-out|payment|place-?order|order-?review|billing|purchase|\/pay\b|basket|\/cart\b/i;
/** A page script that clicks or submits. */
const SCRIPT_ACTS = /\.click\s*\(|\.submit\s*\(|requestSubmit|dispatchEvent|\.press\s*\(/;

/** The controls of the page the bot last saw, by ref, and where that page is. */
export class PageNames {
	private readonly names = new Map<string, string>();
	url: string | undefined;
	title: string | undefined;

	/** Takes in what a browser call showed: a snapshot, a page diff's added lines, the page's address and title. */
	saw(result: { snapshot?: string | undefined; url?: string | undefined }): void {
		if (result.url && result.url !== this.url) {
			this.names.clear();
			this.url = result.url;
		}
		for (const line of (result.snapshot ?? "").split("\n")) {
			const header = /^(URL|Title):\s*(.*)$/.exec(line.trim());
			if (header?.[1] === "URL" && header[2] && header[2] !== this.url) {
				this.names.clear();
				this.url = header[2];
			} else if (header?.[1] === "Title") this.title = header[2];
			const element = /^[+\s]*\[(\d+)\]\s+(\S+)(?:\s+"(.*)")?/.exec(line);
			if (element) this.names.set(element[1]!, element[3] ?? "");
		}
	}

	/** The words of the control `ref`, as the page showed them; undefined when it was never seen. */
	name(ref: string): string | undefined {
		return this.names.get(ref.trim().replace(/^\[|\].*$/g, ""));
	}

	/** Whether the page is one where a purchase is finished. */
	checkout(): boolean {
		return CHECKOUT_PAGE.test(this.url ?? "") || CHECKOUT_PAGE.test(this.title ?? "");
	}
}

/** Whether words on a control take a purchase's last step. */
export const isLastStep = (words: string) => LAST_STEP.test(words.trim().replace(/\s+/g, " "));

type Step = { ref?: unknown; do?: unknown; text?: unknown };

/** The last step of a purchase `tool` would take with `args` on `page`, in a few words; undefined when it takes none. */
export function purchaseStep(tool: string, args: Record<string, unknown>, page: PageNames): string | undefined {
	const step = (one: Step): string | undefined => {
		const kind = String(one.do ?? "");
		const ref = typeof one.ref === "string" ? one.ref : "";
		if (kind === "click" || kind === "double_click") {
			const name = page.name(ref);
			if (name !== undefined) return isLastStep(name) ? `clicking "${name}"` : undefined;
			return page.checkout() ? "clicking a control on a checkout page" : undefined;
		}
		if (kind === "press" && /^(?:enter|return)$/i.test(String(one.text ?? "").trim()) && page.checkout())
			return "pressing Enter on a checkout page";
		return undefined;
	};
	if (tool === "browser_act") return step(args);
	if (tool === "browser_steps" && Array.isArray(args.steps))
		for (const one of args.steps as Step[]) {
			const taken = step(one);
			if (taken) return taken;
		}
	if (
		tool === "browser_page" &&
		args.action === "evaluate" &&
		page.checkout() &&
		SCRIPT_ACTS.test(String(args.script ?? ""))
	)
		return "a page script that clicks or submits on a checkout page";
	if (tool === "computer_act" && page.checkout()) {
		if (args.action === "click" || args.action === "double_click") return "a desktop click on a checkout page";
		if (
			args.action === "key" &&
			Array.isArray(args.keys) &&
			args.keys.some((key) => /^(?:return|enter|kp_enter)$/i.test(String(key)))
		)
			return "pressing Enter on a checkout page";
	}
	return undefined;
}

/** What the bot is told when it reached for a purchase's last step without a confirmation. */
export const purchaseRefusal = (taken: string) =>
	`Not done: ${taken} looks like the last step of a purchase, which needs the owner's confirmation first. Call confirm_purchase with the site, what is being bought and the total the page shows (or buy, where it is offered); once the owner confirms, take this step again within 10 minutes. Never look for another way to finish it.`;

/** Whether the owner confirmed a purchase for this bot within the last ten minutes. Runs in the account's scope. */
export async function purchaseConfirmed(sql: Pick<Sql, "query">, botId: string, now = Date.now()): Promise<boolean> {
	const { rows } = await sql.query<{ id: string }>(
		"SELECT id FROM actions WHERE bot_id = $1 AND approved_at > $2 AND intent->>'tool' IN ($3, $4) LIMIT 1",
		[botId, now - PURCHASE_PASS_MS, ...CONFIRMING],
	);
	return rows.length > 0;
}

/** confirm_purchase: a card the owner answers before the bot's browser takes a purchase's last step. */
export function confirmPurchaseTool(gate: Gate): ToolRegistration {
	return defineTool({
		name: "confirm_purchase",
		description:
			"Ask the owner to confirm a purchase before its last step (Place order, Pay, Buy now, Book now), which your browser does not take without it. Give the site, what is being bought and the total exactly as the page shows them. Their answer comes as a message; once confirmed, take the step within 10 minutes.",
		deferred: true,
		parameters: obj({
			site: str({ description: "The shop or site, as its address shows it" }),
			item: str({ description: "What is being bought, with the quantity" }),
			total: str({ description: "The total with its currency, as the page shows it" }),
			amount: opt(num({ description: "The total as a number, when the page shows one" })),
		}),
		execute: async (args) => {
			const result = await gate(
				{
					tool: PURCHASE_ACTION,
					title: `Place the order on ${args.site}: ${args.item}, ${args.total}`,
					target: args.site,
					args: { site: args.site, item: args.item, total: args.total, nonce: crypto.randomUUID() },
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
