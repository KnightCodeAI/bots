import type { Card } from "@heygofer/protocol";
import { useState } from "react";
import { Button } from "../../../primitives/Button.tsx";
import { Markdown } from "../../../shared/rich/Markdown.tsx";

type QuestionCardData = Extract<Card, { type: "question" }>;

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function joinedAnswers(questions: readonly { question: string }[], picks: readonly string[]): string {
	return questions.map((one, index) => `${one.question} ${picks[index] ?? ""}`.trim()).join("\n");
}

export function splitAnswers(
	questions: readonly { question: string; choices: readonly string[] }[],
	answer: string,
): string[] | undefined {
	const lines = answer.split("\n");
	const picks = questions.map((one, index) =>
		lines[index]?.startsWith(`${one.question} `) ? lines[index].slice(one.question.length + 1) : "",
	);
	const exact =
		picks.every((pick, index) => questions[index]!.choices.includes(pick)) &&
		joinedAnswers(questions, picks) === answer;
	return exact ? picks : undefined;
}

function Choices({
	choices,
	picked,
	answered,
	label,
	onPick,
}: {
	choices: readonly string[];
	picked: string | undefined;
	answered: boolean;
	label: string;
	onPick: (choice: string) => void;
}) {
	return (
		<div className="kb-answers" role="group" aria-label={label} data-ref="card-answer">
			{choices.map((choice, index) =>
				answered && picked !== choice ? null : (
					<button
						key={choice}
						type="button"
						className="kb-answer"
						aria-pressed={picked === choice}
						disabled={answered}
						onClick={() => onPick(choice)}
					>
						<span className="kb-keycap" data-ref="card-key">
							{LETTERS[index] ?? "•"}
						</span>
						<span className="kb-answer__text">
							<span className="kb-answer__label" data-ref="card-choice">
								{choice}
							</span>
						</span>
					</button>
				),
			)}
		</div>
	);
}

function SeveralQuestions({ card, onAnswer }: { card: QuestionCardData; onAnswer: (value: string) => void }) {
	const questions = [{ question: card.question, choices: card.choices }, ...(card.more ?? [])];
	const [chosen, setPicks] = useState<string[]>([]);
	const answered = card.answer !== undefined;
	const given = answered ? splitAnswers(questions, card.answer!) : undefined;
	const picks = given ?? chosen;
	const ready = questions.every((_, index) => picks[index] !== undefined);
	return (
		<div className="kb-msg-card" role="group" aria-label={card.question} data-ref="card">
			<section className="kb-msg-card__surface">
				{card.content && <Markdown className="kb-prose kb-card-body" text={card.content} />}
				{questions.map((one, index) => (
					<div key={`${index}:${one.question}`} className="kb-msg-card__part">
						<div className="kb-msg-card__head">
							<p className="kb-msg-card__question" data-ref="card-question">
								<span className={answered ? "kb-msg-card__question--answered" : undefined}>{one.question}</span>
							</p>
						</div>
						{answered && !given ? null : (
							<Choices
								choices={one.choices}
								picked={picks[index]}
								answered={answered}
								label={one.question}
								onPick={(choice) =>
									setPicks((current) => {
										const next = [...current];
										next[index] = choice;
										return next;
									})
								}
							/>
						)}
					</div>
				))}
				{answered ? (
					given ? null : (
						<p className="kb-msg-card__answer" data-ref="card-answer">
							{card.answer}
						</p>
					)
				) : (
					<div className="kb-msg-card__send">
						<Button variant="primary" disabled={!ready} onClick={() => onAnswer(joinedAnswers(questions, picks))}>
							Send answers
						</Button>
					</div>
				)}
			</section>
		</div>
	);
}

export function QuestionCard({ card, onAnswer }: { card: QuestionCardData; onAnswer: (value: string) => void }) {
	if (card.more?.length) return <SeveralQuestions card={card} onAnswer={onAnswer} />;
	const answered = card.answer !== undefined;
	const shown = answered ? card.choices.filter((choice) => choice === card.answer) : card.choices;
	const answerShown = answered && shown.length === 0 ? [card.answer!] : shown;
	return (
		<div className="kb-msg-card" role="group" aria-label={card.question} data-ref="card">
			<section className="kb-msg-card__surface">
				<div className="kb-msg-card__head">
					<p className="kb-msg-card__question" data-ref="card-question">
						<span className={answered ? "kb-msg-card__question--answered" : undefined}>{card.question}</span>
					</p>
				</div>
				{card.content && <Markdown className="kb-prose kb-card-body" text={card.content} />}
				<div className="kb-answers" role="group" aria-label="Your answer" data-ref="card-answer">
					{answerShown.map((choice) => {
						const index = card.choices.indexOf(choice);
						const letter = index >= 0 ? (LETTERS[index] ?? "•") : "•";
						return (
							<button
								key={choice}
								type="button"
								className="kb-answer"
								aria-pressed={answered}
								disabled={answered}
								onClick={() => onAnswer(choice)}
							>
								<span className="kb-keycap" data-ref="card-key">
									{letter}
								</span>
								<span className="kb-answer__text">
									<span className="kb-answer__label" data-ref="card-choice">
										{choice}
									</span>
								</span>
							</button>
						);
					})}
				</div>
			</section>
		</div>
	);
}
