// A bot set to live calls: the call bar tries a live call (the microphone, a WebRTC offer to the server), and without
// an OpenAI key says so and offers a call that takes turns instead.
import { expect, test } from "./fixtures.ts";

test.use({
	permissions: ["microphone"],
	launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
});

test("a live call without an OpenAI key says why and offers taking turns", async ({ page }) => {
	await page.goto("/bots/reviewer?pane=details");
	await page.getByRole("complementary", { name: "Conversation details" }).getByRole("tab", { name: "Advanced" }).click();
	const calls = page.getByRole("combobox", { name: "Calls" });
	await expect(calls).toHaveText("Take turns");
	await calls.click();
	await page.getByRole("option", { name: "Live (OpenAI)" }).click();
	await expect(calls).toHaveText("Live (OpenAI)");

	// The soundwave beside the mic starts the call; the + menu no longer holds it.
	await page.getByRole("button", { name: "Composer actions" }).click();
	await expect(page.getByRole("menuitem", { name: "Voice call" })).toHaveCount(0);
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "Voice call", exact: true }).click();
	const bar = page.locator('[data-ref="call-bar"]');
	await expect(bar.getByRole("group", { name: "Live call with Reviewer" })).toBeVisible();
	await expect(bar.locator('[data-ref="call-status"]')).toHaveText(/your own OpenAI key/);
	await bar.getByRole("button", { name: "Take turns instead" }).click();
	await expect(bar.getByRole("group", { name: "Voice call with Reviewer" })).toBeVisible();
	await bar.getByRole("button", { name: "End call" }).click();
	await expect(bar).toHaveCount(0);
});
