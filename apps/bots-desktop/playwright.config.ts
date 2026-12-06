// End-to-end tests of the built app (bun run build first): Electron launched by Playwright, one test at a time.
import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: "./e2e",
	testMatch: "**/*.e2e.ts",
	workers: 1,
	timeout: 60_000,
	reporter: process.env.CI ? [["github"], ["list"]] : "list",
	outputDir: "./test-results",
});
