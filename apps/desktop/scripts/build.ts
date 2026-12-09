// Builds the desktop app into dist/: the main process and the preload as CommonJS bundles for Electron (main.cjs,
// preload.cjs), and the renderer with Vite (renderer/).
//   node --experimental-strip-types scripts/build.ts
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build as esbuild } from "esbuild";
import { build as vite } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
rmSync(`${root}dist`, { recursive: true, force: true });

const node = { bundle: true, platform: "node", format: "cjs", target: "node22", sourcemap: true, logLevel: "warning" } as const;
await esbuild({
	...node,
	entryPoints: [`${root}src/main/index.ts`],
	outfile: `${root}dist/main.cjs`,
	// Electron provides these at run time; the provider catalog loads its own files lazily.
	external: ["electron"],
});
// A sandboxed preload may require only "electron": everything else is bundled in.
await esbuild({ ...node, entryPoints: [`${root}src/preload/index.ts`], outfile: `${root}dist/preload.cjs`, external: ["electron"] });
await vite({ configFile: `${root}vite.config.ts`, logLevel: "warn" });
console.log("built dist/main.cjs, dist/preload.cjs, dist/renderer");
