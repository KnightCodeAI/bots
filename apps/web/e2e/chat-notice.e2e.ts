// Notices about a chat show as a strip above the message box, not a pop-up: one that goes by itself, and the dropped
// connection's, which stays until the app is back.
import { expect, test } from "./fixtures.ts";

test("a pin shows as a strip above the message box, and goes", async ({ page }) => {
	await page.goto("/bots/reviewer?pane=closed");
	const message = page.locator(".kb-transcript .kb-entry--message:not(.kb-entry--user)").first();
	await message.hover();
	await message.getByRole("button", { name: "More message actions" }).click();
	await page.getByRole("menuitem", { name: "Pin" }).click();
	const strip = page.locator('[data-ref="chat-notice"]');
	await expect(strip).toContainText("Pinned");
	await expect(page.locator(".kb-toast-layer").getByText("Pinned")).toHaveCount(0);
	await strip.getByRole("button", { name: "Dismiss" }).click();
	await expect(strip).toHaveCount(0);
});
