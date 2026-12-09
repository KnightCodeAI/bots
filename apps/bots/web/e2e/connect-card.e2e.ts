// A bot's offer to connect an app shows the app's own logo from the catalog, as the app list does, not its initial.
import { defaultSeed } from "@knightcode/bots-protocol";
import { expect, test } from "./fixtures.ts";

const LOGO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#e1306c"/></svg>')}`;

test("a connect card in the chat shows the app's logo", async ({ page }) => {
	const seed = defaultSeed();
	seed.catalog = seed.catalog.map((entry) => (entry.id === "notion" ? { ...entry, icon: LOGO } : entry));
	const thread = seed.threads["bot:reviewer"]!;
	thread.entries.push({
		kind: "card",
		id: "connect-notion",
		createdAt: Date.now(),
		card: { type: "connect-app", appId: "notion", name: "Notion", description: "Pages, databases and comments" },
	});
	await page.route("**/__seed/connect-logo.json", (route) => route.fulfill({ json: seed }));
	await page.goto("/bots/reviewer?seed=connect-logo&pane=closed");
	const card = page.getByRole("group", { name: "Connect Notion" });
	await expect(card.locator("img.kb-app-tile__image")).toHaveAttribute("src", LOGO);
	await expect(card.locator(".kb-tool-icon")).toHaveCount(0);
});
