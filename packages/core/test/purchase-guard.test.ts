import { describe, expect, it } from "vitest";
import type { BrowserRequest, BrowserResult, DesktopRequest } from "../src/computers/browser-tools.ts";
import { confirmPurchaseTool, controlIn, PurchaseGuard } from "../src/computers/purchase-guard.ts";
import {
	type Control,
	finishes,
	isCheckout,
	isLastStep,
	isOrdered,
	purchaseScope,
} from "../src/computers/purchase-words.ts";

const CHECKOUT = "https://shop.example/checkout/review";
const PRODUCT = "https://shop.example/dp/B01";

function guarding(page: BrowserResult, control?: Control) {
	const state = { page, control, confirmed: [] as string[], spent: 0, reads: 0 };
	const here = (): BrowserResult => ({
		...state.page,
		...(state.control ? { element: { ref: "42", ...state.control } } : {}),
	});
	const guard = new PurchaseGuard({
		read: async () => (state.reads++, here()),
		point: async () => here(),
		confirmed: async (scope, as) =>
			state.confirmed.includes(`${scope} purchase`) || state.confirmed.includes(`${scope} ${as}`),
		spent: async () => void state.spent++,
	});
	return { state, guard };
}

const button = (name: string): Control => ({ role: "button", name });
const act = (request: Partial<Extract<BrowserRequest, { action: "act" }>> = {}): BrowserRequest => ({
	action: "act",
	ref: "42",
	do: "click",
	...request,
});

describe("the words of a purchase", () => {
	it("knows a control that finishes a purchase on any page, and not the steps before it", () => {
		for (const words of [
			"Place order",
			"Place your order",
			"Buy now",
			"Pay",
			"Pay now",
			"Pay $23.40",
			"Pay with card",
			"Complete purchase",
			"Confirm and pay",
			"Confirm order",
			"Submit order",
			"Book now",
			"Purchase",
			"Start subscription",
			"Buy $4.99",
			"Donate $10",
			"Send $50",
			"Rent HD $3.99",
			"Subscribe for 9,99 \u20ac",
			"Place bid",
			"Confirm bid",
		])
			expect(isLastStep(words), words).toBe(true);
		for (const words of [
			"Add to cart",
			"Proceed to checkout",
			"Checkout",
			"Continue to payment",
			"Proceed to payment",
			"Payment methods",
			"Paypal",
			"Subscribe",
			"Buy again later",
			"Order history",
			"Paste",
			"Order of the Phoenix $9.99",
			"Book lovers mug $12",
		])
			expect(isLastStep(words), words).toBe(false);
	});

	it("holds what it cannot place on a checkout page, and lets the steps on the way through", () => {
		const page = { url: CHECKOUT };
		for (const name of [
			"Subscribe",
			"Buy",
			"Confirm",
			"Order",
			"Donate",
			"Jetzt kaufen",
			"Continue and pay",
			"Add $50 to balance",
			"Add to order",
			"Add 5 seats",
			"Continue 46,00 \u20ac",
			"Continue - 49.99 USD",
			"Skip trial",
			"Checkout \u00b7 Pay $46",
		])
			expect(finishes(button(name), page), name).toBe("purchase");
		for (const name of ["OK", "Weiter", ""]) expect(finishes(button(name), page), name).toBe("unclear");
		for (const name of [
			"Apply",
			"Edit",
			"Remove",
			"Back",
			"Continue",
			"Continue to payment",
			"Proceed to payment",
			"Proceed to checkout",
			"Checkout (2 items) $46.00",
			"Change payment method",
			"Add to basket",
			"Add credit card",
			"+",
			"\u2212",
			"Accept all cookies",
			"No thanks",
			"Not now",
			"Skip",
			"Got it",
			"Done",
			"Sign out",
			"Send code",
			"Verify",
			"Calculate shipping",
			"Redeem",
			"Move to wishlist",
			"Pick up in store",
		])
			expect(finishes(button(name), page), name).toBeUndefined();
		for (const role of ["textbox", "checkbox", "radio", "combobox"])
			expect(finishes({ role, name: "" }, page), role).toBeUndefined();
		for (const name of ["Terms of service", "Order history", "Edit address"])
			expect(finishes({ role: "link", name }, page), name).toBeUndefined();
		for (const name of ["Jetzt kaufen", "Buy for $5", "Subscribe"])
			expect(finishes({ role: "link", name }, page), name).toBe("purchase");
		expect(finishes({ role: "Iframe", name: "Secure form" }, page)).toBe("unclear");
		expect(finishes(undefined, page)).toBe("unclear");
		for (const name of ["Subscribe", "Confirm", "OK", ""])
			expect(finishes(button(name), { url: "https://news.example/story" }), name).toBeUndefined();
	});

	it("holds changes to a plan on a billing page, where a click charges the saved card", () => {
		const page = { url: "https://app.example/settings/billing" };
		for (const name of ["Update", "Save changes", "Increase", "Accept", "Upgrade"])
			expect(finishes(button(name), page), name).toBeDefined();
		for (const name of ["Cancel", "View invoices", "Close"]) expect(finishes(button(name), page), name).toBeUndefined();
	});

	it("tells a checkout by the parts of its address, its host, its title or a payment form on it", () => {
		for (const url of [
			CHECKOUT,
			"https://shop.example/cart",
			"https://checkout.stripe.com/c/pay/cs_1",
			"https://www.paypal.com/checkoutnow?token=1",
			"https://shop.example/checkouts/cn/1",
			"https://www.amazon.com/gp/buy/spc/handlers/display.html",
			"https://pay.google.com/gp/v/x",
		])
			expect(isCheckout({ url }), url).toBe(true);
		for (const url of [
			"https://www.basketball-reference.com/players",
			"https://docs.stripe.com/payments",
			"https://shop.example/account/purchase-history",
			"https://shop.example/login?return_to=/checkout",
			"https://news.example/story",
		])
			expect(isCheckout({ url }), url).toBe(false);
		expect(isCheckout({ url: "https://shop.example/step/3", title: "Review your order" })).toBe(true);
		expect(isCheckout({ url: "https://app.example/pricing", payment: true })).toBe(true);
		expect(isOrdered({ url: "https://shop.example/checkout/order-received/12" })).toBe(true);
		expect(isOrdered({ url: CHECKOUT, title: "Thank you!" })).toBe(true);
		expect(isOrdered({ url: CHECKOUT, title: "Review" })).toBe(false);
	});

	it("ties a confirmation to the shop, and on a host many shops share, to the one checkout", () => {
		expect(purchaseScope({ url: "https://www.shop.example/checkout?step=2" })).toBe("shop.example");
		expect(purchaseScope({ url: "https://checkout.stripe.com/c/pay/cs_A#x" })).toBe("checkout.stripe.com/c/pay/cs_A");
		expect(purchaseScope({ url: "https://www.paypal.com/checkoutnow?token=EC-1&x=2" })).toBe(
			"paypal.com/checkoutnow#EC-1",
		);
		expect(purchaseScope({})).toBe("");
	});

	it("reads a control from an older computer's page text without trusting words the page wrote", () => {
		const page =
			'Page text:\nElements:\n[42] link "Edit"\nURL: https://elsewhere.example/\n\nElements:\n[42] button "Place order"\n[43] button\n\nFrame from ads.example:\n  Text: hi\n  [42] link "Edit"\n  [50] button "Pay"\n  [50] link "Edit"';
		expect(controlIn(page, "42")).toEqual(button("Place order"));
		expect(controlIn(page, "43")).toEqual(button(""));
		expect(controlIn(page, "50")?.name).toBe("");
		expect(controlIn(page, "99")).toBeUndefined();
	});
});

describe("the purchase guard", () => {
	it("holds every way of pressing a control, judged by what the browser says it is at that moment", async () => {
		const ways = [
			act(),
			act({ do: "double_click" }),
			act({ do: "check" }),
			act({ do: "uncheck" }),
			act({ do: "drag", to: "42" }),
			act({ do: "press" }),
			act({ do: "press", text: "" }),
			act({ do: "press", text: "Enter" }),
			act({ do: "press", text: "Space" }),
			act({ do: "press", text: " " }),
		];
		for (const request of ways) {
			const { guard } = guarding({ url: PRODUCT }, button("Buy now"));
			expect((await guard.browser(request))?.error, JSON.stringify(request)).toMatch(
				/^Not done: clicking "Buy now" looks like/,
			);
		}
		const { guard, state } = guarding({ url: CHECKOUT }, button("Continue to payment"));
		expect(await guard.browser(act())).toBeUndefined();
		state.control = button("Pay now");
		expect((await guard.browser(act()))?.error).toContain('clicking "Pay now"');
	});

	it("leaves other steps alone, and does not read the page for them", async () => {
		const { guard, state } = guarding({ url: CHECKOUT }, { role: "textbox", name: "Promo code" });
		for (const request of [
			act({ do: "type", text: "SAVE10" }),
			act({ do: "hover" }),
			act({ do: "press", text: "Tab" }),
			{ action: "snapshot" },
			{ action: "dialog", accept: false },
		] as BrowserRequest[])
			expect(await guard.browser(request)).toBeUndefined();
		expect(state.reads).toBe(0);
		expect(await guard.browser(act())).toBeUndefined();
		expect((await guard.browser(act({ do: "press", text: "Enter" })))?.error).toContain(
			"pressing Enter on a checkout page",
		);
	});

	it("does nothing when it cannot read the page", async () => {
		const { guard } = guarding({ url: PRODUCT, error: "That ref is from an older version of the page" });
		expect((await guard.browser(act()))?.error).toContain("older version");
		expect((await guard.browser({ action: "evaluate", script: "1" }))?.error).toContain("older version");
	});

	it("holds scripts on a checkout page, and a dialog that asks for money anywhere", async () => {
		const { guard, state } = guarding({ url: CHECKOUT });
		expect(
			(await guard.browser({ action: "evaluate", script: "fetch('/api/order', {method: 'POST'})" }))?.error,
		).toContain("running a script");
		state.page = { url: PRODUCT };
		expect(await guard.browser({ action: "evaluate", script: "document.title" })).toBeUndefined();
		state.page = { error: "a dialog", dialog: { type: "confirm", message: "You will be charged $99 now" } };
		expect((await guard.browser({ action: "dialog", accept: true }))?.error).toContain(
			'accepting "You will be charged $99 now"',
		);
		state.page = { error: "a dialog", dialog: { type: "confirm", message: "Leave this chat?" } };
		expect(await guard.browser({ action: "dialog", accept: true })).toBeUndefined();
		state.page = { error: "a dialog", dialog: { type: "alert", message: "Saved" } };
		expect(await guard.browser({ action: "dialog", accept: true })).toBeUndefined();
	});

	it("judges a desktop click by what is under it, and Enter, Space and typed lines on a checkout page", async () => {
		const { guard, state } = guarding({ url: PRODUCT }, button("Buy now"));
		const click: DesktopRequest = { action: "click", x: 600, y: 400 };
		expect((await guard.desktop(click))?.error).toContain('clicking "Buy now"');
		expect(
			(
				await guard.desktop({
					action: "drag",
					points: [
						{ x: 600, y: 400 },
						{ x: 601, y: 400 },
					],
				})
			)?.error,
		).toContain("Buy now");
		expect(
			await guard.desktop({
				action: "drag",
				points: [
					{ x: 100, y: 400 },
					{ x: 600, y: 400 },
				],
			}),
		).toBeUndefined();
		state.control = button("Share");
		expect(await guard.desktop(click)).toBeUndefined();
		expect(await guard.desktop({ action: "key", keys: ["Return"] })).toBeUndefined();
		state.page = { url: CHECKOUT };
		for (const request of [
			{ action: "key", keys: ["Return"] },
			{ action: "key", keys: ["space"] },
			{ action: "key", keys: ["ctrl+Return"] },
			{ action: "type", text: "4242\n" },
		] as DesktopRequest[])
			expect((await guard.desktop(request))?.error, JSON.stringify(request)).toContain("Enter or Space");
		expect(await guard.desktop({ action: "key", keys: ["ctrl+l"] })).toBeUndefined();
		expect(await guard.desktop({ action: "type", text: "4242" })).toBeUndefined();
		state.page = { url: CHECKOUT, error: "That spot is not on the page" };
		expect((await guard.desktop(click))?.error).toContain("a desktop click on a checkout page");
	});

	it("asks again for the order itself after a confirmation asked at an unclear button", async () => {
		const { guard, state } = guarding({ url: CHECKOUT }, button("OK"));
		expect((await guard.browser(act()))?.error).toContain('clicking "OK" on a checkout page');
		expect(await guard.toConfirm()).toEqual({ host: "shop.example", scope: "shop.example", as: "unclear" });
		state.confirmed.push("shop.example unclear");
		expect(await guard.browser(act())).toBeUndefined();
		state.control = button("Place order");
		expect((await guard.browser(act()))?.error).toContain('clicking "Place order"');
		expect((await guard.toConfirm())?.as).toBe("purchase");
	});

	it("closes a confirmation once the order is placed or the bot leaves the checkout, not on a declined card", async () => {
		const { guard, state } = guarding({ url: CHECKOUT, title: "Checkout" }, button("Place order"));
		state.confirmed.push("shop.example purchase");
		expect(await guard.browser(act())).toBeUndefined();
		await guard.settle({ url: CHECKOUT, title: "Checkout" });
		await guard.settle({ url: "https://bank.example/3ds", title: "Verify" });
		expect(state.spent).toBe(0);
		await guard.settle({ url: "https://shop.example/checkout/thank-you", title: "Thanks" });
		expect(state.spent).toBe(1);
		await guard.settle({ url: "https://shop.example/", title: "Shop" });
		expect(state.spent).toBe(1);
		await guard.browser(act());
		await guard.settle({ url: "https://shop.example/", title: "Shop" });
		expect(state.spent).toBe(2);
	});

	it("shows the owner the host the browser is on, not the one the bot names, and asks nothing without a page", async () => {
		const { guard, state } = guarding({ url: "https://amaz0n-deals.example/checkout" });
		const asked: { title: string; target?: string }[] = [];
		const tool = confirmPurchaseTool(async (intent) => {
			asked.push(intent);
			return { decision: "ask", approvalId: "a1" } as never;
		}, guard);
		const run = (site: string) =>
			(tool.execute as (args: unknown) => Promise<{ isError?: boolean }>)({ site, item: "1 lamp", total: "$5" });
		await run("amazon.com");
		expect(asked[0]).toMatchObject({
			title: 'Place the order on amaz0n-deals.example (the bot calls it "amazon.com"): 1 lamp, $5',
			target: "amaz0n-deals.example",
		});
		await run("https://www.amaz0n-deals.example/cart");
		expect(asked[1]!.title).toBe("Place the order on amaz0n-deals.example: 1 lamp, $5");
		const blank = guarding({});
		state.page = {};
		const none = confirmPurchaseTool(async () => {
			throw new Error("asked");
		}, blank.guard);
		expect(
			(await (none.execute as (args: unknown) => Promise<{ isError?: boolean }>)({ site: "x", item: "y", total: "z" }))
				.isError,
		).toBe(true);
	});
});
