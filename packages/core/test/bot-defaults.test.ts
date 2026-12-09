import { expect, it } from "vitest";
import { appsOffAfter } from "../src/bots/bots.ts";
import { teamText } from "../src/groups/message-bot.ts";

it("lists the owner's other bots by name and purpose for message_bot, or nothing when there are none", () => {
	expect(teamText([])).toBeUndefined();
	const text = teamText([
		{ name: "Researcher", purpose: "Researches competitors and markets" },
		{ name: "Inbox", purpose: "" },
	])!;
	expect(text).toContain("message_bot");
	expect(text).toContain("- Researcher: Researches competitors and markets");
	expect(text.split("\n").at(-1)).toBe("- Inbox");
});

it("remembers a connected app the owner switched off, forgets it once switched back on, and ignores a removed one", () => {
	const connected = ["gmail", "github", "slack"];
	expect(appsOffAfter({ appIds: ["gmail", "github"] }, ["github"], connected)).toEqual(["gmail"]);
	expect(appsOffAfter({ appIds: ["github"], appsOff: ["gmail"] }, ["github", "gmail"], connected)).toEqual([]);
	expect(appsOffAfter({ appIds: ["github", "my-server"] }, ["github"], connected)).toEqual([]);
	expect(appsOffAfter({ appIds: ["github"], appsOff: ["slack"] }, ["github"], connected)).toEqual(["slack"]);
});
