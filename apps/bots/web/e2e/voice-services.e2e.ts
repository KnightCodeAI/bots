// Voices: this computer's own voice by default; a speech service's voices join the list once its key is added in
// Settings, Voice (a key the service refuses is not kept), and removing the key takes them away. The voice set for all
// bots there is each bot's until it picks its own in its Advanced tab.
import { expect, test } from "./fixtures.ts";

test("adding a speech service's key in Settings adds its voices, for all bots and for one", async ({ page }) => {
	await page.goto("/bots/reviewer?pane=details");
	const pane = page.getByRole("complementary", { name: "Conversation details" });
	await pane.getByRole("tab", { name: "Advanced" }).click();
	const botVoice = pane.getByRole("combobox", { name: "Voice" });
	await expect(botVoice).toHaveText("This computer (default)");
	// The bot's tab sends the owner to Settings, Voice for the services.
	await pane.getByRole("button", { name: "Speech services and voices for all bots" }).click();
	const dialog = page.getByRole("dialog");
	const voice = dialog.getByRole("combobox", { name: "Voice" });
	await expect(voice).toHaveText("This computer (default)");

	const eleven = dialog.locator('[data-ref="voice-service-elevenlabs"]');
	await eleven.getByRole("button", { name: "Add key" }).click();
	const field = eleven.getByRole("textbox", { name: "ElevenLabs API key" });
	await field.fill("bad");
	await eleven.getByRole("button", { name: "Save" }).click();
	await expect(page.getByText("That key was not added", { exact: true })).toBeVisible();
	await field.fill("el-good-key");
	await eleven.getByRole("button", { name: "Save" }).click();
	await expect(eleven.getByRole("button", { name: "Remove key" })).toBeVisible();

	// For all bots.
	await voice.click();
	await page.getByRole("option", { name: "ElevenLabs: Brook" }).click();
	await expect(voice).toHaveText("ElevenLabs: Brook");
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kb-voice-prefs") ?? "{}")["*"])).toMatchObject({
		voice: "elevenlabs:elevenlabs-two",
	});

	// A bot follows it until it picks its own; its own choice is kept for it alone.
	await page.goBack();
	await expect(dialog).toHaveCount(0);
	await pane.getByRole("tab", { name: "Advanced" }).click();
	await expect(botVoice).toHaveText("Same as all bots");
	await botVoice.click();
	await page.getByRole("option", { name: "ElevenLabs: Aria" }).click();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kb-voice-prefs") ?? "{}").reviewer)).toMatchObject({
		voice: expect.stringMatching(/^elevenlabs:/),
	});
});
