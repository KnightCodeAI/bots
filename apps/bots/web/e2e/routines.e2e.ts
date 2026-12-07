// apps/bots/web/e2e/routines.e2e.ts
import { expect, test } from "./fixtures.ts";
import { compareToReference } from "./reference/compare.ts";
test("a new routine asks only its name, when and what, and the rest folds under More options", async ({ page }) => {
	await page.goto("/bots/reviewer/routines/new");
	const sheet = page.locator('[data-ref="routine-sheet"]');
	await expect(sheet.getByRole("combobox", { name: "When" })).toHaveText("Every day");
	await expect(sheet.getByRole("textbox", { name: "Time" })).toHaveValue("09:00");
	await expect(sheet.getByRole("switch", { name: "Use its own model" })).toHaveCount(0);
	// Saving needs only what to do: the name is taken from it.
	const save = sheet.getByRole("button", { name: "Save routine" });
	await expect(save).toBeDisabled();
	await sheet.getByRole("textbox", { name: "What to do" }).fill("Check the release notes. Then post a summary.");
	await expect(sheet.getByRole("textbox", { name: "Name" })).toHaveAttribute("placeholder", "Check the release notes");
	// The watch: a page, feed or price, by its web address; not one, it cannot be saved.
	await sheet.getByRole("switch", { name: "Only wake the bot when this changes" }).click();
	await sheet.getByRole("textbox", { name: "Web address to check" }).fill("not a page");
	await expect(save).toBeDisabled();
	await sheet.getByRole("textbox", { name: "Web address to check" }).fill("https://example.com/notes");
	await expect(save).toBeEnabled();
	await sheet.getByRole("combobox", { name: "When" }).click();
	await page.getByRole("option", { name: "Every week", exact: true }).click();
	await expect(sheet.getByRole("combobox", { name: "Day" })).toHaveText("Monday");
	await save.click();
	await expect(sheet).toHaveCount(0);
	const pane = page.getByRole("complementary", { name: "Conversation details" });
	await expect(pane.getByText("Check the release notes", { exact: true })).toBeVisible();
	await expect(pane.getByText(/^Mondays at 9:00\sAM, if example\.com changed$/)).toBeVisible();
});

test("create a routine with a grant and every trigger kind available", async ({ page }) => {
	await page.goto("/bots/reviewer/routines/new");
	await page.getByRole("button", { name: "More options" }).click();
	await page.getByRole("button", { name: "Add trigger" }).click();
	for (const kind of ["Schedule", "GitHub", "Slack", "Email", "App event", "Webhook", "Watch an app, file or command"])
		await expect(page.getByRole("menuitem", { name: kind })).toBeVisible();
	await page.getByRole("menuitem", { name: "Watch an app, file or command" }).click();
	await page.getByRole("combobox", { name: "What to watch" }).selectOption("command");
	await expect(page.getByTestId("computer-hours-estimate")).toBeVisible();
	await expect(page.getByRole("group", { name: "Allowed actions" })).toBeVisible();
});
test("centers the New routine icon with its label", async ({ page }) => {
	await page.goto("/bots/inbox?pane=details");
	const button = page.getByRole("button", { name: "New routine", exact: true });
	await expect(button).toBeVisible();
	await page.evaluate(() => document.fonts.ready);
	const buttonBox = await button.boundingBox();
	const iconBox = await button.locator("svg").boundingBox();
	expect(buttonBox).not.toBeNull();
	expect(iconBox).not.toBeNull();
	expect(Math.abs(iconBox!.y + iconBox!.height / 2 - (buttonBox!.y + buttonBox!.height / 2))).toBeLessThanOrEqual(0.5);
	await button.click();
	await expect(page).toHaveURL(/\/bots\/inbox\/routines\/new$/);
});

test("routine names match the Model configuration typography, each with when it runs and a switch", async ({ page }) => {
	await page.goto("/bots/reviewer?pane=details");
	const pane = page.getByRole("complementary", { name: "Conversation details" });
	const modelLabel = pane.locator('[data-ref="settings-group"] .kb-group__row > span').first();
	const routineRows = pane.locator(".kb-routine-row");
	await expect(modelLabel).toBeVisible();
	await expect(routineRows).toHaveCount(2);
	const typography = await modelLabel.evaluate((element) => {
		const style = getComputedStyle(element);
		return {
			fontFamily: style.fontFamily,
			fontSize: style.fontSize,
			fontWeight: style.fontWeight,
			lineHeight: style.lineHeight,
			letterSpacing: style.letterSpacing,
		};
	});
	for (const row of await routineRows.all()) {
		const label = row.locator(".kb-routine-row__name");
		for (const [property, value] of Object.entries(typography)) {
			const cssProperty = property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
			await expect(label).toHaveCSS(cssProperty, value);
		}
		await expect(row.locator(".kb-routine-row__when")).not.toBeEmpty();
		await expect(row.getByRole("switch")).toBeVisible();
	}
});

for (const screen of ["routines", "routine-edit", "activity", "usage"])
	test(`${screen} matches the reference`, async ({ page }) => compareToReference(page, screen));
