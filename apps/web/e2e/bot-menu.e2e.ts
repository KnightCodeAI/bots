import { expect, test } from "./fixtures.ts";

test("renames a bot and moves it between sections from its sidebar menu", async ({ page }) => {
	await page.goto("/bots/reviewer");
	const nav = page.getByRole("navigation").first();

	await nav.getByRole("button", { name: "Reviewer actions", exact: true }).click();
	await page.getByRole("menuitem", { name: "Rename", exact: true }).click();
	const dialog = page.getByRole("dialog", { name: "Rename Reviewer" });
	const field = dialog.getByRole("textbox", { name: "Name" });
	await expect(field).toHaveValue("Reviewer");
	await field.fill("Code reviewer");
	await field.press("Enter");
	await expect(dialog).toHaveCount(0);
	await expect(nav.getByRole("link", { name: /Code reviewer/ }).first()).toBeVisible();

	await nav.getByRole("button", { name: "Inbox actions", exact: true }).click();
	await page.getByRole("menuitem", { name: "Move to section" }).click();
	await expect(page.getByRole("menuitem", { name: "Work", exact: true })).toBeDisabled();
	await page.keyboard.press("Escape");
	await page.keyboard.press("Escape");

	await nav.getByRole("button", { name: "Analyst actions", exact: true }).click();
	await page.getByRole("menuitem", { name: "Move to section" }).click();
	await page.getByRole("menuitem", { name: "New section…" }).click();
	const naming = page.getByRole("dialog", { name: "New section" });
	await naming.getByRole("textbox", { name: "Section name" }).fill("Reviews");
	await naming.getByRole("button", { name: "Move Analyst there" }).click();
	await expect(naming).toHaveCount(0);
	const sections = nav.locator('[data-ref="sidebar-section"]');
	await expect(sections.filter({ hasText: "Reviews" })).toContainText("1");

	await nav.getByRole("button", { name: "Analyst actions", exact: true }).click();
	await page.getByRole("menuitem", { name: "Move to section" }).click();
	await page.getByRole("menuitem", { name: "Remove from Reviews" }).click();
	await expect(sections.filter({ hasText: "Reviews" })).toHaveCount(0);
});
