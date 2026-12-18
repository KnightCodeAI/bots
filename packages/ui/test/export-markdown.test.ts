import type { Entry } from "@heygofer/protocol";
import { expect, it } from "vitest";
import { chatMarkdown, exportFileName } from "../src/features/chat/export-markdown.ts";

const at = Date.UTC(2026, 11, 6, 9, 30);

it("writes messages, cards, notes and routine runs in order, leaving out a reply still streaming", () => {
	const entries = [
		{
			kind: "message",
			id: "m1",
			role: "user",
			text: "Mail Dana",
			createdAt: at,
			attachments: [{ id: "f1", name: "brief.pdf" }],
		},
		{
			kind: "card",
			id: "c1",
			createdAt: at + 1,
			card: {
				type: "approval",
				approval: {
					id: "a1",
					botId: "b1",
					digest: "d",
					action: {
						tool: "email.send",
						title: "Email dana@example.com: Hi",
						details: [{ label: "Body", value: "hello\nDana" }],
					},
					expiresAt: at,
					state: "allowed",
				},
			},
		},
		{ kind: "event", id: "e1", text: "The model did not answer.", createdAt: at + 2 },
		{
			kind: "routine-run",
			id: "r1",
			createdAt: at + 3,
			name: "Inbox triage",
			source: "schedule",
			title: "Every morning",
			label: "Sorting the inbox",
			prompt: "Sort it",
			status: "done",
			messages: [{ id: "r1m", text: "Two invoices filed.", createdAt: at + 4 }],
		},
		{ kind: "message", id: "m2", role: "assistant", text: "Typing…", createdAt: at + 5, streaming: true },
	] as unknown as Entry[];
	const text = chatMarkdown({ name: "Echo" }, entries, { now: at, timeZone: "UTC", ownerName: "Raghav" });
	expect(text).toBe(
		[
			"# Chat with Echo",
			"",
			"Exported 6 Dec 2026, 09:30.",
			"",
			"### Raghav · 6 Dec 2026, 09:30",
			"",
			"Mail Dana",
			"",
			"📎 brief.pdf",
			"",
			"### Echo · 6 Dec 2026, 09:30",
			"",
			"**Approval (allowed):** Email dana@example.com: Hi",
			"- Body: hello Dana",
			"",
			"*6 Dec 2026, 09:30: The model did not answer.*",
			"",
			"### Routine: Inbox triage · 6 Dec 2026, 09:30",
			"",
			"Sorting the inbox (done)",
			"",
			"Two invoices filed.",
			"",
		].join("\n"),
	);
});

it("names the file after the bot and the day, without characters a file name cannot hold", () => {
	expect(exportFileName({ name: "Ops: inbox/bot" }, at)).toBe("Ops  inbox bot chat 2026-12-06.md");
});

it("names who else wrote a message", () => {
	const entries = [
		{ kind: "message", id: "m1", role: "user", from: "Email from ada@example.com", text: "Hello", createdAt: at },
	] as Entry[];
	expect(chatMarkdown({ name: "Rover" }, entries, { now: at, timeZone: "UTC" })).toContain(
		"### Email from ada@example.com · ",
	);
});
