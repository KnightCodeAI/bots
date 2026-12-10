import { expect, test } from "./fixtures.ts";

test.skip("lists your messages, jumps to the picked one, and closes with Escape", async ({ page }) => {
	await page.goto("/bots/inbox?pane=closed");
	const toggle = page.getByRole("button", { name: "Your messages", exact: true });
	const sent = page.locator(".kb-transcript .kb-entry--user");
	await expect(sent.first()).toBeVisible();
	const count = await sent.count();
	expect(count).toBeGreaterThan(0);

	await toggle.click();
	const stack = page.getByRole("list", { name: "Your messages" });
	await expect(stack.getByRole("button")).toHaveCount(count);
	await expect(page.getByRole("button", { name: "Close your messages", exact: true })).toHaveAttribute(
		"aria-expanded",
		"true",
	);
	await expect(stack.getByRole("button").last()).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(stack).toHaveCount(0);
	await expect(toggle).toBeFocused();

	await page.getByRole("log", { name: "Conversation transcript" }).evaluate((el) => {
		el.scrollTop = el.scrollHeight;
	});
	await toggle.click();
	await stack.getByRole("button").first().click();
	await expect(stack).toHaveCount(0);
	await expect(sent.first()).toBeInViewport();
});
