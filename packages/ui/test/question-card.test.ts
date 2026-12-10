import { describe, expect, it } from "vitest";
import { joinedAnswers, splitAnswers } from "../src/features/chat/cards/QuestionCard.tsx";

const questions = [
	{ question: "Which day suits the dentist?", choices: ["Tuesday", "Thursday"] },
	{ question: "Morning or afternoon?", choices: ["Morning", "Afternoon"] },
];

describe("several questions in one card", () => {
	it("sends one line per question and reads each pick back from it", () => {
		const sent = joinedAnswers(questions, ["Thursday", "Morning"]);
		expect(sent).toBe("Which day suits the dentist? Thursday\nMorning or afternoon? Morning");
		expect(splitAnswers(questions, sent)).toEqual(["Thursday", "Morning"]);
	});

	it("keeps an answer typed in the chat whole, since it is not one pick per question", () => {
		expect(splitAnswers(questions, "Thursday morning works")).toBeUndefined();
		expect(splitAnswers(questions, "Which day suits the dentist? Friday\nMorning or afternoon? 5pm")).toBeUndefined();
	});
});
