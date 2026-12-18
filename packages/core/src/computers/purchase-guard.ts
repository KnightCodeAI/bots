import { defineTool, type ToolRegistration } from "@knightcode/durable";
import type { Sql } from "@heygofer/ports";
import { num, obj, opt, str } from "@knightcode/schema";
import { END_TURN, type Gate, gateMessage } from "../actions/action-tools.ts";

export const PURCHASE_PASS_MS = 10 * 60_000;
export const PURCHASE_ACTION = "browser.purchase";
const CARD_PURCHASE_ACTION = "payments.purchase";

const LAST_STEP =
	/^(?:place (?:my |your |the )?order|buy(?: it)? now|pay(?: now| securely| with\b| \S*\d)?|complete (?:my |your |the )?(?:purchase|order|payment|booking|checkout)|confirm (?:and pay|& pay|(?:my |your |the )?(?:purchase|order|payment|booking))|submit (?:my |your |the )?(?:order|payment)|book now|order now|purchase(?: now)?|subscribe and pay|start (?:my |your )?(?:paid )?(?:subscription|membership)|checkout now|proceed to payment|make payment)\b/i;
const CHECKOUT_PAGE = /checkout|check-out|payment|place-?order|order-?review|billing|purchase|\/pay\b|basket|\/cart\b/i;
const BARE_LAST_STEP =
	/^(?:subscribe|buy|order|confirm|book|donate|submit|finish|reserve|rent|renew|upgrade)(?: now| today)?$/i;
const TO_CHECKOUT = /^(?:(?:proceed|go|continue) to )?check ?out\b(?! now| and\b| &)/i;
const STAYS_OPEN =
	/^(?:(?:add|apply|edit|change|modify|update|remove|delete|clear|back|go back|return|previous|continue|next|proceed to (?:delivery|shipping)|close|dismiss|cancel|save|select|choose|show|hide|view|see|more|less|menu|search|find|sign in|log ?in|create (?:an )?account|help|chat|open|expand|collapse|toggle|copy|share|print|(?:accept|allow|reject|decline)(?: all)?(?: cookies)?$|use|deliver|ship|increase|decrease|quantity|qty)\b|[+\-\u2212\u2013\u00d7]$)/i;
const SPENDS =
	/[$\u20ac\u00a3\u20b9\u00a5]\s?\d|\b(?:pay|buy|purchase|subscribe|donate|funds|credits|money|balance)\b|(?:\band|&|\+) (?:place|submit|order|confirm|book)\b/i;
const FIELDS = new Set([
	"textbox",
	"searchbox",
	"combobox",
	"listbox",
	"option",
	"checkbox",
	"radio",
	"switch",
	"slider",
	"spinbutton",
	"tab",
]);
const SCRIPT_ACTS = /\.click\s*\(|\.submit\s*\(|requestSubmit|dispatchEvent|\.press\s*\(/;

export class PageNames {
	private readonly names = new Map<string, { role: string; name: string }>();
	private read = false;
	url: string | undefined;
	title: string | undefined;

	saw(result: { snapshot?: string | undefined; url?: string | undefined }): void {
		if (result.url && result.url !== this.url) {
			this.names.clear();
			this.url = result.url;
		}
		if (result.snapshot) this.read = true;
		for (const line of (result.snapshot ?? "").split("\n")) {
			const header = /^(URL|Title):\s*(.*)$/.exec(line.trim());
			if (header?.[1] === "URL" && header[2] && header[2] !== this.url) {
				this.names.clear();
				this.url = header[2];
			} else if (header?.[1] === "Title") this.title = header[2];
			const element = /^[+\s]*\[(\d+)\]\s+(\S+)(?:\s+"(.*)")?/.exec(line);
			if (element) this.names.set(element[1]!, { role: element[2]!, name: element[3] ?? "" });
		}
	}

	control(ref: string): { role: string; name: string } | undefined {
		return this.names.get(ref.trim().replace(/^\[|\].*$/g, ""));
	}

	unread(tool: string): "snapshot" | "location" | undefined {
		if (tool === "browser_act" || tool === "browser_steps") return this.read ? undefined : "snapshot";
		if (tool === "browser_page" || tool === "computer_act") return this.url ? undefined : "location";
		return undefined;
	}

	host(): string {
		try {
			return new URL(this.url ?? "").hostname.replace(/^www\./, "");
		} catch {
			return "";
		}
	}

	checkout(): boolean {
		return CHECKOUT_PAGE.test(this.url ?? "") || CHECKOUT_PAGE.test(this.title ?? "");
	}
}

export const isLastStep = (words: string) => LAST_STEP.test(words.trim().replace(/\s+/g, " "));

const staysOpen = (words: string) => TO_CHECKOUT.test(words) || (STAYS_OPEN.test(words) && !SPENDS.test(words));

function finishesCheckout({ role, name }: { role: string; name: string }): boolean {
	const words = name.trim().replace(/\s+/g, " ");
	if (FIELDS.has(role)) return false;
	if (!words) return true;
	return role === "button" ? !staysOpen(words) : BARE_LAST_STEP.test(words);
}

type Step = { ref?: unknown; do?: unknown; text?: unknown };

export function purchaseStep(tool: string, args: Record<string, unknown>, page: PageNames): string | undefined {
	const step = (one: Step): string | undefined => {
		const kind = String(one.do ?? "");
		const ref = typeof one.ref === "string" ? one.ref : "";
		if (kind === "click" || kind === "double_click") {
			const control = page.control(ref);
			if (control && isLastStep(control.name)) return `clicking "${control.name}"`;
			if (!page.checkout() || (control && !finishesCheckout(control))) return undefined;
			return control?.name ? `clicking "${control.name}" on a checkout page` : "clicking a control on a checkout page";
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

export const purchaseRefusal = (taken: string) =>
	`Not done: ${taken} looks like the last step of a purchase, which needs the owner's confirmation first. Call confirm_purchase with the site, what is being bought and the total the page shows (or buy, where it is offered); once the owner confirms, take this step again within 10 minutes. Ask from this page: a confirmation counts only on the site it was asked from. Never look for another way to finish it.`;

export async function purchaseConfirmed(
	sql: Pick<Sql, "query">,
	botId: string,
	host: string,
	now = Date.now(),
): Promise<boolean> {
	const { rows } = await sql.query<{ id: string }>(
		"SELECT id FROM actions WHERE bot_id = $1 AND approved_at > $2 AND (intent->>'tool' = $3 OR (intent->>'tool' = $4 AND intent->'args'->>'host' = $5)) LIMIT 1",
		[botId, now - PURCHASE_PASS_MS, CARD_PURCHASE_ACTION, PURCHASE_ACTION, host],
	);
	return rows.length > 0;
}

export function confirmPurchaseTool(gate: Gate, page: Pick<PageNames, "host">): ToolRegistration {
	return defineTool({
		name: "confirm_purchase",
		description:
			"Ask the owner to confirm a purchase before its last step (Place order, Pay, Buy now, Book now), which your browser does not take without it. Ask from the page that last step is on: the confirmation counts only on that site. Give the site, what is being bought and the total exactly as the page shows them. Their answer comes as a message; once confirmed, take the step within 10 minutes.",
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
					args: { site: args.site, item: args.item, total: args.total, host: page.host(), nonce: crypto.randomUUID() },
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
