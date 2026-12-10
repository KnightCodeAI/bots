import { describe, expect, it } from "vitest";
import { answeredCard, answerNote } from "../src/inbox/owner-cards.ts";

describe("question card answers", () => {
	it("tells the bot every answer when the card asked several questions", () => {
		const card = {
			type: "question" as const,
			question: "Which day?",
			choices: ["Tuesday", "Thursday"],
			allowOther: true,
			more: [{ question: "What time?", choices: ["Morning", "Afternoon"] }],
		};
		const answered = answeredCard(card, "Which day? Thursday\nWhat time? Morning")!;
		expect(answerNote(answered)).toBe("The owner answered your questions:\nWhich day? Thursday\nWhat time? Morning");
		expect(answerNote(answeredCard({ ...card, more: undefined }, "Tuesday")!)).toBe(
			'The owner answered your question "Which day?": Tuesday',
		);
	});
});
