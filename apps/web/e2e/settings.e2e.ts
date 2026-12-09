// apps/web/e2e/settings.e2e.ts
import { expect, test } from "./fixtures.ts";
import { compareToReference } from "./reference/compare.ts";
test("billing enforces the $5 minimum and shows the fee", async ({ page }) => {
	await page.goto("/settings/billing");
	await page.getByRole("spinbutton", { name: "Amount" }).fill("4");
	await expect(page.getByRole("button", { name: "Add credits" })).toBeDisabled();
	for (const amount of ["$5", "$15", "$25"]) await expect(page.getByRole("button", { name: amount })).toBeVisible();
});
test("vault never shows values and the bots' one email address is human-friendly", async ({ page }) => {
	await page.goto("/settings/vault");
	await expect(page.getByTestId("vault-value")).toHaveCount(0);
	await page.goto("/settings/channels");
	// One address per account, the owner's handle: every bot sends from it under its own name.
	await expect(page.getByText(/^[a-z0-9-]{3,20}@bots\.knightcode\.dev$/)).toBeVisible();
});
test("onboarding checklist items disappear when done", async ({ page }) => {
	await page.goto("/?onboarding=1");
	await expect(page.getByRole("list", { name: "Get started" }).getByRole("listitem")).toHaveCount(5);
	// KnightCode's own baseline of the checklist (the reference has no onboarding screen).
	await expect(page.getByRole("list", { name: "Get started" })).toHaveScreenshot("onboarding-checklist.png");
	await page.getByRole("button", { name: /^Choose when bots ask for approval/ }).click();
	const review = page.getByRole("switch", { name: "Auto-Review" });
	const reviewed = await review.isChecked();
	await review.click();
	await expect(review).toBeChecked({ checked: !reviewed });
	await page.goBack();
	const steps = page.getByRole("list", { name: "Get started" }).getByRole("listitem");
	await expect(steps).toHaveCount(4);
	await expect(steps.filter({ hasText: "Choose when bots ask for approval" })).toHaveCount(0);
});
for (const screen of ["settings-account", "settings-approvals", "settings-vault", "settings-payments", "settings-channels", "settings-billing", "onboarding"])
	test(`${screen} matches the reference`, async ({ page }) => compareToReference(page, screen));

test("General holds how bots talk to you and how the chat works on this device", async ({ page }) => {
	await page.goto("/settings/account");
	const dialog = page.getByRole("dialog");
	// The plan lives on Usage now, not at the top of General.
	await expect(dialog.getByText("How bots talk to you")).toBeVisible();
	await dialog.getByRole("combobox", { name: "Talking style" }).click();
	await page.getByRole("option", { name: "Casual" }).click();
	await expect(dialog.getByRole("combobox", { name: "Talking style" })).toHaveText("Casual");
	await expect(dialog.getByRole("switch", { name: "Quick updates while working" })).toBeChecked();

	await dialog.getByRole("combobox", { name: "Your messages" }).click();
	await page.getByRole("option", { name: "Neutral" }).click();
	await expect(page.locator("html")).toHaveAttribute("data-bubbles", "neutral");

	await dialog.getByRole("combobox", { name: "Sending while a bot works" }).click();
	await page.getByRole("option", { name: "Send it when the bot is done" }).click();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kb.prefs") ?? "{}").waitWhileBusy)).toBe(true);
	await expect(dialog.getByRole("combobox", { name: "Send messages with" })).toHaveText("Enter");
	await page.screenshot({ path: "test-results/general-settings.png", fullPage: false });
});
