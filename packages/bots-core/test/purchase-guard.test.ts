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

	it("forgets a page's controls once the browser is on another page", () => {
		const page = checkout();
		page.saw({
			url: "https://shop.example/thanks",
			snapshot: 'URL: https://shop.example/thanks\nElements:\n[40] link "Continue shopping"',
		});
		expect(page.name("13")).toBeUndefined();
		expect(purchaseStep("browser_act", { ref: "13", do: "click" }, page)).toBeUndefined();
	});
});
