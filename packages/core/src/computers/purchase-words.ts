const AMOUNT_SHAPE = String.raw`[$\u20ac\u00a3\u20b9\u00a5]\s?\d|\d[\d.,]*\s?(?:[\u20ac\u00a3\u20b9\u00a5]|(?:usd|eur|gbp|inr|jpy|cad|aud|chf|sek|nok|dkk|pln|brl|mxn)\b)`;
const AMOUNT = new RegExp(AMOUNT_SHAPE, "i");

const LAST_STEP =
	/^(?:place (?:my |your |the )?(?:order|bid)|buy(?: it)? now|pay(?: now| securely| with\b| \S*\d)?|complete (?:my |your |the )?(?:purchase|order|payment|booking|checkout)|confirm (?:and pay|& pay|(?:my |your |the )?(?:purchase|order|payment|booking|bid))|submit (?:my |your |the )?(?:order|payment)|book now|order now|purchase(?: now)?|subscribe and pay|start (?:my |your )?(?:paid )?(?:subscription|membership)|checkout now|make payment)\b/i;
const PRICED = new RegExp(
	String.raw`^(?:buy|rent|subscribe|join|donate|give|bid|send|pay|tip|upgrade|order|book|purchase|reserve|start|renew)(?: \S+)? ?(?:${AMOUNT_SHAPE})`,
	"i",
);

const BARE_LAST_STEP =
	/^(?:subscribe|buy|order|confirm|book|donate|submit|finish|reserve|rent|renew|upgrade|join)(?: now| today)?$/i;
const SPENDS =
	/\b(?:pay|buy|purchase|subscribe|donate|funds|credits?(?! card)|money|balance|top[ -]?up|seats?|licen[cs]es?|plan|subscription|membership|trial)\b|\b(?:place|submit|confirm) (?:\w+ )?(?:order|booking)\b|\bto (?:my |your |the )?order\b|kauf|bestell|zahlen|achet|command|payer|compra|pagar|acquist|betal|\u8cfc\u5165|\u6ce8\u6587|\u652f\u4ed8|\u8d2d\u4e70/i;
const JOINED = /(?:\band|&|\+) (?:pay|place|submit|order|confirm|book|buy|subscribe|renew)\b/i;

const TO_CHECKOUT = /^(?:(?:proceed|go|continue) to )?check ?out\b(?! now)/i;
const LEADS_NOWHERE =
	/^(?:(?:back|go back|return|previous|close|dismiss|cancel|show|hide|view|see|menu|search|find|sign in|log ?in|sign out|log ?out|help|chat|expand|collapse|copy|share|print|no,? thanks|no,? thank you|not now|maybe later|skip(?! (?:the |my )?trial)|got it|done|send (?:me )?(?:a |the )?(?:new )?(?:code|otp)|resend|verify|calculate|edit|remove|delete|clear|move to|reject|decline)\b|(?:accept|allow) (?:all|cookies)\b|[+\-\u2212\u2013\u00d7]$)/i;
const ON_THE_WAY =
	/^(?:add|apply|redeem|change|modify|update|continue|next|proceed to (?:delivery|shipping|payment)|save|select|choose|use|deliver|ship|pick ?up|quantity|qty|increase|decrease|less|more|open|create (?:an )?account)\b/i;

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

const CHECKOUT_PART =
	/^(?:check-?outs?|checkoutnow|cart|basket|bag|payment|pay|buy|spc|place-?order|order-?review|review-?order|(?:check-?out|cart|payment)[-_.][\w.-]+)$/i;
const BILLING_PART = /^(?:billing|subscriptions?|plan|upgrade)$/i;
const CHECKOUT_HOST = /^(?:secure-?)?(?:checkout|pay|payments?|buy|billing|donate|cart)\./i;
const CHECKOUT_TITLE =
	/\b(?:check ?out|place (?:your )?order|review (?:your )?order|order review|payment (?:details|method|information)|secure payment)\b/i;
const ORDERED =
	/thank[-_ ]?you|order[-_ ]?(?:received|confirmed|confirmation|placed|complete)|payment[-_ ]?(?:success|complete|received)|\/(?:receipt|success)\b/i;
const SHARED_CHECKOUTS =
	/(?:^|\.)(?:stripe\.com|paypal\.com|pay\.google\.com|paddle\.com|razorpay\.com|lemonsqueezy\.com|klarna\.com|adyen\.com|checkout\.com|mollie\.com|square\.link)$/i;
const SESSION_PARTS = ["token", "session_id", "order_id", "orderId"];

export type Page = { url?: string | undefined; title?: string | undefined; payment?: boolean | undefined };
export type Control = { role: string; name: string };

const addressOf = (page: Page): URL | undefined => {
	try {
		return new URL(page.url ?? "");
	} catch {
		return undefined;
	}
};

const parts = (page: Page) => addressOf(page)?.pathname.split("/").filter(Boolean) ?? [];
const tidy = (words: string) => words.replace(/\s+/g, " ").trim();

export const hostOfPage = (page: Page) => addressOf(page)?.hostname.replace(/^www\./, "") ?? "";

export function purchaseScope(page: Page): string {
	const address = addressOf(page);
	const host = hostOfPage(page);
	if (!address || !SHARED_CHECKOUTS.test(host)) return host;
	const session = SESSION_PARTS.map((part) => address.searchParams.get(part)).find(Boolean) ?? "";
	return `${host}${address.pathname}${session && `#${session}`}`;
}

const billing = (page: Page) => parts(page).some((part) => BILLING_PART.test(part));

export const isCheckout = (page: Page) =>
	page.payment === true ||
	parts(page).some((part) => CHECKOUT_PART.test(part)) ||
	billing(page) ||
	CHECKOUT_HOST.test(addressOf(page)?.hostname ?? "") ||
	CHECKOUT_TITLE.test(page.title ?? "");

export const isOrdered = (page: Page) =>
	ORDERED.test(addressOf(page)?.pathname ?? "") || ORDERED.test(page.title ?? "");

export const isLastStep = (words: string) => {
	const said = tidy(words);
	return LAST_STEP.test(said) || PRICED.test(said);
};

export const asksForMoney = (words: string) => AMOUNT.test(words) || SPENDS.test(words);

function staysOpen(words: string, page: Page): boolean {
	if (JOINED.test(words)) return false;
	if (LEADS_NOWHERE.test(words)) return true;
	if (billing(page)) return false;
	if (TO_CHECKOUT.test(words)) return !SPENDS.test(words);
	return ON_THE_WAY.test(words) && !asksForMoney(words);
}

export function finishes(control: Control | undefined, page: Page): "purchase" | "unclear" | undefined {
	const words = tidy(control?.name ?? "");
	if (isLastStep(words)) return "purchase";
	if (!isCheckout(page) || (control && FIELDS.has(control.role))) return undefined;
	if (!words || /iframe/i.test(control?.role ?? "")) return "unclear";
	if (control?.role !== "button")
		return BARE_LAST_STEP.test(words) || (!LEADS_NOWHERE.test(words) && asksForMoney(words)) ? "purchase" : undefined;
	if (staysOpen(words, page)) return undefined;
	return BARE_LAST_STEP.test(words) || asksForMoney(words) ? "purchase" : "unclear";
}
