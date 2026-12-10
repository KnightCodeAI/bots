import { expect, test } from "./fixtures.ts";

for (const theme of ["dark", "light"] as const) {
	test(`details dropdowns match their triggers in ${theme} mode`, async ({ page }) => {
		await page.emulateMedia({ colorScheme: theme });
		await page.goto("/bots/reviewer?pane=details");
		const model = await page.getByRole("combobox", { name: "Model", exact: true }).boundingBox();
		const approvals = await page.getByRole("combobox", { name: "Approvals", exact: true }).boundingBox();
		expect(model!.height).toBe(approvals!.height);
		for (const name of ["Approvals"]) {
			const trigger = page.getByRole("combobox", { name, exact: true });
			const fontSize = await trigger.evaluate((el) => getComputedStyle(el).fontSize);
			const control = await trigger.boundingBox();
			await trigger.click();
			const option = page.getByRole("option").first();
			await expect(option).toHaveCSS("font-size", fontSize);
			await expect(option).toHaveCSS("line-height", "18px");
			await expect(option).toHaveCSS("height", "28px");
			await page
				.getByRole("listbox")
				.evaluate((el) => Promise.all((el.closest(".kb-floating") ?? el).getAnimations().map((a) => a.finished)));
			const popup = await page.getByRole("listbox").boundingBox();
			expect(popup!.width).toBeGreaterThanOrEqual(control!.width);
			expect(popup!.x + popup!.width).toBeLessThanOrEqual(page.viewportSize()!.width - 8);
			await page.keyboard.press("Escape");
		}
	});
}

test("panel selects stay compact and support keyboard selection", async ({ page }) => {
	await page.goto("/bots/reviewer/settings");
	const trigger = page
		.getByRole("complementary", { name: "Conversation details" })
		.getByRole("combobox", { name: "Notifications", exact: true });
	await trigger.focus();
	await page.keyboard.press("ArrowDown");
	const option = page.getByRole("option", { name: "Never", exact: true });
	await expect(option).toHaveCSS("font-size", "13px");
	await expect(option).toHaveCSS("height", "28px");
	await page.keyboard.press("End");
	await expect(option).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(trigger).toHaveText("Never");
	await expect(trigger).toBeFocused();
});
