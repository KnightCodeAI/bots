import { defineConfig } from "@playwright/test";
import { REFERENCE_DIR } from "./vite.config.ts";

const PORT = Number(process.env.E2E_WEB_PORT ?? 5190);
const REAL = process.env.BOTS_BACKEND === "real";
const REFERENCE_TITLE = /matches the reference/;

export default defineConfig({
	testDir: "e2e",
	testMatch: "**/*.e2e.ts",
	fullyParallel: !REAL,
	...(REAL ? { workers: 1, globalSetup: "./e2e/global-setup.ts", timeout: 120_000 } : {}),
	forbidOnly: Boolean(process.env.CI),
	updateSnapshots: "none",
	reporter: process.env.CI ? "github" : "list",
	use: {
		baseURL: `http://localhost:${PORT}`,
		viewport: { width: 1440, height: 900 },
		deviceScaleFactor: 1,
		timezoneId: "Asia/Kolkata",
		locale: "en-US",
		contextOptions: { reducedMotion: "reduce" },
	},
	expect: { ...(REAL ? { timeout: 30_000 } : {}), toHaveScreenshot: { animations: "disabled", caret: "hide", scale: "css" } },
	projects: [
		{
			name: "ui",
			grepInvert: REFERENCE_TITLE,
			snapshotPathTemplate: "{testDir}/__screenshots__/{testFileName}/{arg}{ext}",
		},
		{
			name: "reference",
			grep: REFERENCE_TITLE,
			snapshotPathTemplate: `${REFERENCE_DIR.replace(/\\/g, "/")}/screens/{arg}{ext}`,
		},
	],
	webServer: {
		command: `bunx vite --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}`,
		env: REAL ? { BOTS_API_URL: `http://127.0.0.1:${process.env.E2E_WORKER_PORT ?? 8799}`, BOTS_REFERENCE_DIR: REFERENCE_DIR } : { VITE_FAKE: "1", BOTS_REFERENCE_DIR: REFERENCE_DIR },
		reuseExistingServer: !process.env.CI && !REAL,
		timeout: 60_000,
	},
});
