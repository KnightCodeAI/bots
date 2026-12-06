// An event trigger's words: an event starts the routine only when its title or text holds one of them, any case. The
// outside-text fence around the event is not the event, so its own words never match.
import type { Routine } from "@knightcode/bots-protocol";
import { describe, expect, it } from "vitest";
import { mailEvent } from "../src/routines/email-trigger.ts";
import { mentions, routineMatches } from "../src/routines/fire.ts";
import { webhookEventOf } from "../src/routines/webhook.ts";

const routine = (triggers: Routine["triggers"]) => ({ triggers }) as Routine;
const mail = (subject: string, body: string) =>
	mailEvent(
		{ from: "billing@acme.test", raw: `From: billing@acme.test\r\nSubject: ${subject}\r\n\r\n${body}` },
		"bot_1",
	);

describe("trigger words", () => {
	it("starts on an email that mentions one of the words, in the subject or the body, any case", () => {
		const words = routine([{ kind: "email", allowUnauthenticated: true, words: ["invoice", "Overdue"] }]);
		expect(routineMatches(words, mail("Your INVOICE for May", "Thanks."))).toBe(true);
		expect(routineMatches(words, mail("Hello", "This is now overdue."))).toBe(true);
		expect(routineMatches(words, mail("Lunch on Friday?", "See you there."))).toBe(false);
		expect(
			routineMatches(
				routine([{ kind: "email", allowUnauthenticated: true }]),
				mail("Lunch on Friday?", "See you there."),
			),
		).toBe(true);
	});

	it("keeps the trigger's other filters: words narrow, never widen", () => {
		const fromSam = routine([{ kind: "email", allowUnauthenticated: true, from: "sam@acme.test", words: ["invoice"] }]);
		expect(routineMatches(fromSam, mail("Invoice", "Due today."))).toBe(false);
	});

	it("does not match the outside-text fence's own words, and ignores empty words", () => {
		const event = mail("Hi", "Nothing here.");
		expect(mentions({ kind: "email", words: ["instructions"] }, event)).toBe(false);
		expect(mentions({ kind: "email", words: ["outside text"] }, event)).toBe(false);
		expect(mentions({ kind: "email", words: ["  ", ""] }, event)).toBe(true);
	});

	it("reads a webhook's body for its words", () => {
		const event = webhookEventOf({
			id: "wh_1",
			body: JSON.stringify({ type: "deploy", data: { environment: "production" } }),
		});
		expect(routineMatches(routine([{ kind: "webhook", id: "wh_1", words: ["production"] }]), event)).toBe(true);
		expect(routineMatches(routine([{ kind: "webhook", id: "wh_1", words: ["staging"] }]), event)).toBe(false);
	});
});
