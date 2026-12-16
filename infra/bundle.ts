import type { BuildOptions } from "esbuild";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../", import.meta.url));

// Bundling these breaks them: pg's optional native binding, ws's optional speedups, the S3 client's optional
// credential providers. The image installs them as dependencies.
const EXTERNAL = ["pg-native", "bufferutil", "utf-8-validate", "@aws-sdk/*", "@smithy/*", "harfbuzzjs"];

export const bundleOptions = {
	absWorkingDir: root,
	bundle: true,
	platform: "node",
	target: "node24",
	format: "esm",
	sourcemap: true,
	external: EXTERNAL,
	// CommonJS dependencies (pg, graphile-worker) call require(); an ESM bundle gets one.
	banner: {
		js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
	},
	logLevel: "warning",
} satisfies BuildOptions;
