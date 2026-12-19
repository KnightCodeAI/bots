import { expect, REAL, test } from "./fixtures.ts";

test.describe("a call the server refuses", () => {
	test.skip(REAL, "the fake backend refuses the call");

	test("is said when the button has no words of its own", async ({ page }) => {
		await page.goto("/settings/channels?refuse=deleteChannelLink");
		await page.getByRole("button", { name: /^Remove/ }).first().click();
		await expect(page.locator("[data-sileo-toast]")).toContainText("That did not work");
		await expect(page.locator("[data-sileo-toast]")).toContainText("Refused for this test.");
		await expect(page.getByText("@raghav on Telegram")).toBeVisible();
	});

	test("is said once, in the button's own words when it has them", async ({ page }) => {
		await page.goto("/settings/channels?refuse=linkSlackDms");
		await page.getByRole("button", { name: "Link DMs" }).click();
		await expect(page.locator("[data-sileo-toast]")).toContainText("Your direct messages were not linked");
		await expect(page.getByText("That did not work")).toHaveCount(0);
	});

	for (const [refused, path] of [
		["getChannels", "/settings/channels"],
		["issueTicket", "/bots/reviewer"],
		["setControl", "/bots/social/computer?full=1"],
	] as const)
		test(`is not said for what the app does by itself: ${refused}`, async ({ page }) => {
			const unhandled: string[] = [];
			page.on("pageerror", (error) => unhandled.push(error.message));
			await page.goto(`${path}${path.includes("?") ? "&" : "?"}refuse=${refused}`);
			await page.waitForTimeout(2_500);
			expect(unhandled).toEqual([]);
			await expect(page.getByText("That did not work")).toHaveCount(0);
		});
});
