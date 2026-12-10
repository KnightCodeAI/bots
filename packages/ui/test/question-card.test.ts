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
		expect(
			splitAnswers(
				questions,
				"Which day suits the dentist? Thursday\nMorning or afternoon? Morning\nbut not before 10",
			),
		).toBeUndefined();
	});

	it("reads each answer by its place, so two questions worded alike keep their own picks", () => {
		const twice = [
			{ question: "Which one?", choices: ["A", "B"] },
			{ question: "Which one?", choices: ["A", "B"] },
		];
		expect(splitAnswers(twice, joinedAnswers(twice, ["A", "B"]))).toEqual(["A", "B"]);
	});
});
