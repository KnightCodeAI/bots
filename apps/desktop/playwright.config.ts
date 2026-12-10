import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: "./e2e",
	testMatch: "**/*.e2e.ts",
	workers: 1,
	timeout: 60_000,
	reporter: process.env.CI ? [["github"], ["list"]] : "list",
	outputDir: "./test-results",
});
