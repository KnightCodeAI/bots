import { expect, test } from "./fixtures.ts";

test("adding a speech service's key in Settings adds its voices, for all bots and for one", async ({ page }) => {
	await page.goto("/bots/reviewer?pane=details");
	const pane = page.getByRole("complementary", { name: "Conversation details" });
	await pane.getByRole("tab", { name: "Advanced" }).click();
	const botVoice = pane.getByRole("combobox", { name: "Voice" });
	await expect(botVoice).toHaveText("This computer (default)");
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

	await voice.click();
	await page.getByRole("option", { name: "ElevenLabs: Brook" }).click();
	await expect(voice).toHaveText("ElevenLabs: Brook");
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kb-voice-prefs") ?? "{}")["*"])).toMatchObject({
		voice: "elevenlabs:elevenlabs-two",
	});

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
