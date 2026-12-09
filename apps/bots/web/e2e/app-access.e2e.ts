// A bot's connected-app access is an explicit owner setting, saved without granting other apps.
import { expect, test } from "./fixtures.ts";

test("enables a connected app for one bot and keeps the selection after reopening settings", async ({ page }) => {
	await page.goto("/bots/reviewer/settings");
	const apps = page.getByRole("button", { name: /^Apps/ });
	await apps.click();
	const notion = page.getByRole("switch", { name: "Use Notion", exact: true });
	await expect(notion).toHaveAttribute("aria-checked", "false");
	await notion.click();
	await expect(notion).toHaveAttribute("aria-checked", "true");
	await page.getByRole("button", { name: "Back to Advanced", exact: true }).click();
	await page.getByRole("button", { name: "Reviewer actions", exact: true }).click();
	await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
	await apps.click();
	await expect(notion).toHaveAttribute("aria-checked", "true");
	await page.getByRole("link", { name: "Inbox", exact: true }).click();
	await page.getByRole("button", { name: "Inbox actions", exact: true }).click();
	await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
	await page.getByRole("button", { name: /^Apps/ }).click();
	await expect(page.getByRole("switch", { name: "Use GitHub", exact: true })).toHaveAttribute("aria-checked", "false");
});
