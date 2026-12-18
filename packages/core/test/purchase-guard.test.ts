import { describe, expect, it } from "vitest";
import { isLastStep, PageNames, purchaseStep } from "../src/computers/purchase-guard.ts";

const checkout = () => {
	const page = new PageNames();
	page.saw({
		url: "https://shop.example/checkout/review",
		snapshot:
			'URL: https://shop.example/checkout/review\nTitle: Review your order\nElements:\n[11] textbox "Promo code"\n[12] button "Apply"\n[13] button "Place your order"\n[14] link "Edit address"',
	});
	return page;
};

describe("the last step of a purchase", () => {
	it("knows the words of a control that finishes a purchase, and not the steps before it", () => {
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
		])
			expect(isLastStep(words), words).toBe(true);
		for (const words of [
			"Add to cart",
			"Proceed to checkout",
			"Checkout",
			"Continue to payment",
			"Payment methods",
			"Paypal",
			"Subscribe",
			"Buy again later",
			"Order history",
			"Paste",
		])
			expect(isLastStep(words), words).toBe(false);
	});

	it("refuses a click on such a control by its ref, as the page last showed it", () => {
		const page = checkout();
		expect(purchaseStep("browser_act", { ref: "13", do: "click" }, page)).toBe('clicking "Place your order"');
		expect(purchaseStep("browser_act", { ref: '[13] button "Place your order"', do: "click" }, page)).toBe(
			'clicking "Place your order"',
		);
		expect(purchaseStep("browser_act", { ref: "12", do: "click" }, page)).toBeUndefined();
		expect(purchaseStep("browser_act", { ref: "11", do: "type", text: "SAVE10" }, page)).toBeUndefined();
	});

	it("counts what it cannot name on a checkout page as the last step, and not elsewhere", () => {
		const page = checkout();
		expect(purchaseStep("browser_act", { ref: "99", do: "click" }, page)).toBe("clicking a control on a checkout page");
		expect(purchaseStep("browser_act", { ref: "11", do: "press", text: "Enter" }, page)).toBe(
			"pressing Enter on a checkout page",
		);
		expect(purchaseStep("computer_act", { action: "click", x: 600, y: 400 }, page)).toBe(
			"a desktop click on a checkout page",
		);
		expect(purchaseStep("computer_act", { action: "key", keys: ["Return"] }, page)).toBe(
			"pressing Enter on a checkout page",
		);
		expect(
			purchaseStep("browser_page", { action: "evaluate", script: "document.querySelector('#place').click()" }, page),
		).toBe("a page script that clicks or submits on a checkout page");
		expect(purchaseStep("browser_page", { action: "evaluate", script: "document.title" }, page)).toBeUndefined();
		const news = new PageNames();
		news.saw({
			url: "https://news.example/story",
			snapshot: 'URL: https://news.example/story\nElements:\n[5] button "Share"',
		});
		expect(purchaseStep("browser_act", { ref: "77", do: "click" }, news)).toBeUndefined();
		expect(purchaseStep("computer_act", { action: "click", x: 1, y: 1 }, news)).toBeUndefined();
	});

	it("finds the last step among browser_steps, and in the lines a page diff added", () => {
		const page = checkout();
		page.saw({ snapshot: '+ [21] button "Pay now"\n- [12] button "Apply"' });
		expect(
			purchaseStep(
				"browser_steps",
				{
					steps: [
						{ ref: "11", do: "type", text: "SAVE10" },
						{ ref: "21", do: "click" },
					],
				},
				page,
			),
		).toBe('clicking "Pay now"');
	});

	it("holds any button on a checkout page that is not plainly a step on the way, and leaves fields and other pages alone", () => {
		const on = (url: string, role: string, name?: string) => {
			const page = new PageNames();
			page.saw({ url, snapshot: `Elements:\n[42] ${role}${name === undefined ? "" : ` "${name}"`}` });
			return purchaseStep("browser_act", { ref: "42", do: "click" }, page);
		};
		const pay = "https://checkout.stripe.com/c/pay/cs_1";
		for (const name of [
			"Subscribe",
			"Buy",
			"Confirm",
			"Order",
			"Book",
			"Donate",
			"Jetzt kaufen",
			"Continue and pay",
			"Add $50 to balance",
			"OK",
		])
			expect(on(pay, "button", name), name).toBe(`clicking "${name}" on a checkout page`);
		expect(on(pay, "button")).toBe("clicking a control on a checkout page");
		expect(on(pay, "link", "Subscribe")).toBe('clicking "Subscribe" on a checkout page');
		for (const name of [
			"Apply",
			"Edit",
			"Remove",
			"Back",
			"Continue",
			"Continue to payment",
			"Proceed to checkout",
			"Checkout (2 items) $46.00",
			"Change payment method",
			"Add to basket",
			"+",
			"\u2212",
			"Accept all cookies",
		])
			expect(on(pay, "button", name), name).toBeUndefined();
		for (const role of ["textbox", "checkbox", "radio", "combobox"]) expect(on(pay, role), role).toBeUndefined();
		for (const name of ["Terms of service", "Order history", "Edit address"])
			expect(on(pay, "link", name), name).toBeUndefined();
		for (const name of ["Subscribe", "Confirm", "OK"])
			expect(on("https://news.example/story", "button", name), name).toBeUndefined();
		expect(on("https://news.example/story", "button")).toBeUndefined();
	});

	it("asks to read the page before a step when it has not seen one, as after a restart", () => {
		const page = new PageNames();
		expect(page.unread("browser_act")).toBe("snapshot");
		expect(page.unread("computer_act")).toBe("location");
		expect(page.unread("browser_navigate")).toBeUndefined();
		expect(checkout().unread("browser_act")).toBeUndefined();
		expect(checkout().unread("computer_act")).toBeUndefined();
		expect(checkout().host()).toBe("shop.example");
	});

	it("forgets a page's controls once the browser is on another page", () => {
		const page = checkout();
		page.saw({
			url: "https://shop.example/thanks",
			snapshot: 'URL: https://shop.example/thanks\nElements:\n[40] link "Continue shopping"',
		});
		expect(page.control("13")).toBeUndefined();
		expect(purchaseStep("browser_act", { ref: "13", do: "click" }, page)).toBeUndefined();
	});
});
