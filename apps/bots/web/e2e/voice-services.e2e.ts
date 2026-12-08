// A bot's voice: this computer's own voice by default; a speech service's voices join the list once its key is added
// (a key the service refuses is not kept), and removing the key takes them away.
import { expect, test } from "./fixtures.ts";

test("adding a speech service's key adds its voices to the bot's voice list", async ({ page }) => {
	await page.goto("/bots/reviewer?pane=details");
	await page.getByRole("complementary", { name: "Conversation details" }).getByRole("tab", { name: "Advanced" }).click();
	const voice = page.getByRole("combobox", { name: "Voice" });
	await expect(voice).toHaveText("This computer (default)");

	const eleven = page.locator('[data-ref="voice-service-elevenlabs"]');
	await eleven.getByRole("button", { name: "Add key" }).click();
	const field = eleven.getByRole("textbox", { name: "ElevenLabs API key" });
	await field.fill("bad");
	await eleven.getByRole("button", { name: "Save" }).click();
	await expect(page.getByText("That key was not added", { exact: true })).toBeVisible();
	await field.fill("el-good-key");
	await eleven.getByRole("button", { name: "Save" }).click();
	await expect(eleven.getByRole("button", { name: "Remove key" })).toBeVisible();

	await voice.click();
	await page.getByRole("option", { name: "ElevenLabs: Brook" }).click();
	await expect(voice).toHaveText("ElevenLabs: Brook");
	// The choice is this device's, kept for the bot.
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kb-voice-prefs") ?? "{}").reviewer)).toMatchObject({ voice: "elevenlabs:elevenlabs-two" });

	await eleven.getByRole("button", { name: "Remove key" }).click();
	await expect(eleven.getByRole("button", { name: "Add key" })).toBeVisible();
	await voice.click();
	await expect(page.getByRole("option", { name: "ElevenLabs: Aria" })).toHaveCount(0);
});
