// Usage opens with the last 14 days of model spend as a chart, above the computer hours and the per-bot detail.
import { expect, test } from "./fixtures.ts";

test("Usage shows the last 14 days of model spend above the detail", async ({ page }) => {
	await page.goto("/settings/usage");
	const chart = page.locator('[data-ref="usage-chart"]');
	await expect(chart).toBeVisible();
	await expect(chart.getByRole("img", { name: /Model spend per day/ })).toBeVisible();
	await expect(page.getByText(/on models across \d+ runs?/)).toBeVisible();
	await page.screenshot({ path: "test-results/usage-chart.png" });
});
