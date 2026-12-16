import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { SCOPES } from "@heygofer/adapters/providers/messaging/slack";

it("the Slack app manifest asks for the scopes the server installs with and sends its events to /hooks/slack", () => {
	const manifest = parse(readFileSync(new URL("../slack-app.yml", import.meta.url), "utf8")) as {
		oauth_config: { redirect_urls: string[]; scopes: { bot: string[] } };
		settings: { event_subscriptions: { request_url: string }; interactivity: { request_url: string } };
	};
	expect([...manifest.oauth_config.scopes.bot].sort()).toEqual(SCOPES.split(",").sort());
	expect(manifest.oauth_config.redirect_urls).toEqual(["https://bots.example.com/auth/slack/callback"]);
	expect(manifest.settings.event_subscriptions.request_url).toBe("https://bots.example.com/hooks/slack");
	expect(manifest.settings.interactivity.request_url).toBe("https://bots.example.com/hooks/slack");
});
