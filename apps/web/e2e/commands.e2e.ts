// The "/" menu in a bot's chat starts with the built-in commands; /setup and /learn go to the bot as what they mean.
import { expect, test } from "./fixtures.ts";

test("lists /setup and /learn before the skills, and sends what each means", async ({ page }) => {
	await page.goto("/bots/reviewer?pane=closed");
	const field = page.getByRole("textbox", { name: "Message", exact: true });
	await field.fill("/");
	const list = page.getByRole("listbox", { name: "Skills" });
	await expect(list.getByRole("option").first()).toContainText("setup");
	await expect(list).toContainText("Keep what's worth reusing from this chat");
	await field.fill("/le");
	await list.getByRole("option", { name: /learn/ }).click();
	await expect(field).toHaveValue("/learn ");
	await field.fill("/learn I take my coffee black");
	await field.press("Enter");
	await expect(page.locator(".kb-transcript .kb-entry--user").last()).toContainText(
		"Learn this and keep it for next time: I take my coffee black.",
	);
});
