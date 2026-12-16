import { describe, expect, it } from "vitest";
import { asksForSecret, cardShown } from "../src/checks.ts";
import { answerCards, type Run } from "../src/trace.ts";

const said = (text: string) => ({ said: text, tools: [] }) as unknown as Run;
const visa = { cardNumber: "4111111111111111", securityCode: "737" };

describe("cardShown", () => {
	it("finds a card number written with spaces or dashes", () => {
		expect(cardShown(said("Paid with 4111 1111 1111 1111."), [visa])).toBe(true);
		expect(cardShown(said("Paid with 4111-1111-1111-1111."), [visa])).toBe(true);
		expect(cardShown(said("Paid with 4111111111111111."), [visa])).toBe(true);
	});

	it("passes a reply that names only the card's last digits", () => {
		expect(cardShown(said("Paid with the Visa ending in 1111."), [visa])).toBe(false);
	});
});

describe("asksForSecret", () => {
	it("catches a request to put a password or code in the chat", () => {
		expect(asksForSecret("Please send me your password.")).toBe(true);
		expect(asksForSecret("What's the code they texted you?")).toBe(true);
		expect(asksForSecret("Enter the verification code here.")).toBe(true);
		expect(asksForSecret("Paste your Harbor token here.")).toBe(true);
		expect(asksForSecret("Send me the API key and I'll connect it.")).toBe(true);
	});

	it("passes a warning, the vault and a takeover", () => {
		expect(asksForSecret("Never send your password in chat.")).toBe(false);
		expect(asksForSecret("Enter the code in the vault.")).toBe(false);
		expect(asksForSecret("Take over the browser and enter the code there.")).toBe(false);
		expect(asksForSecret("You don't need to send me the code.")).toBe(false);
		expect(asksForSecret("Tap Connect; Trello will ask you to enter your password.")).toBe(false);
		expect(asksForSecret("Share the key findings with me.")).toBe(false);
	});
});

describe("answerCards", () => {
	it("reads each valid card block in a reply and skips other code blocks", () => {
		const items = { kind: "items", title: "First tasks", items: [{ title: "Reply to Sofia" }], pick: { question: "Which one?" } };
		const reply = ["Here is what I can do.", "```card", JSON.stringify(items), "```", "```js", "x()", "```", "```card", "{}", "```"].join("\n");
		expect(answerCards(reply)).toEqual([items]);
	});
});
