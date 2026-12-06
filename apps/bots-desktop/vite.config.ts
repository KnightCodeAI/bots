// The desktop window's renderer. It builds to dist/renderer, which the main process serves at app://desktop.
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const here = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
	root: `${here}src/renderer`,
	base: "/",
	plugins: [react()],
	build: {
		outDir: `${here}dist/renderer`,
		emptyOutDir: true,
		// The window runs one Chromium; no older browsers to target.
		target: "chrome140",
	},
});
