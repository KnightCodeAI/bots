// An approval card reads what an action would write, field by field, never a secret or a before-and-after twice.
import { expect, it } from "vitest";
import { detailsOf } from "../src/approvals/approvals.ts";

it("lists an app action's fields in words, leaving out secrets and empty ones", () => {
	expect(
		detailsOf({
			tool: "googlecalendar.GOOGLECALENDAR_CREATE_EVENT",
			title: "Google Calendar: Create event",
			args: {
				summary: "Team sync",
				start_datetime: "2026-12-07T10:00",
				attendees: ["dana@example.com", "lee@example.com"],
				sendUpdates: true,
				api_key: "abc",
				description: "",
				location: { name: "Room 2" },
			},
		}).details,
	).toEqual([
		{ label: "Summary", value: "Team sync" },
		{ label: "Start datetime", value: "2026-12-07T10:00" },
		{ label: "Attendees", value: "dana@example.com, lee@example.com" },
		{ label: "Send updates", value: "true" },
		{ label: "Location", value: '{"name":"Room 2"}' },
	]);
});

it("adds nothing for an edit shown as before and after, or for a payload that is not an object", () => {
	expect(
		detailsOf({ tool: "bot.instructions", title: "x", args: { text: "y" }, change: { before: "a", after: "b" } }),
	).toEqual({});
	expect(detailsOf({ tool: "x.y", title: "x", args: "plain" })).toEqual({});
	expect(detailsOf({ tool: "x.y", title: "x", args: { long: "z".repeat(700) } }).details?.[0]?.value).toHaveLength(601);
});
