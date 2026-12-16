import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		environment: "node",
		include: ["test/**/*.test.ts"],
		hookTimeout: 120_000,
		testTimeout: 300_000,
		maxWorkers: 1,
		isolate: false,
	},
});
