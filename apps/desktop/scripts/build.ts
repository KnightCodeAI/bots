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
	external: ["electron"],
});
await esbuild({ ...node, entryPoints: [`${root}src/preload/index.ts`], outfile: `${root}dist/preload.cjs`, external: ["electron"] });
await vite({ configFile: `${root}vite.config.ts`, logLevel: "warn" });
console.log("built dist/main.cjs, dist/preload.cjs, dist/renderer");
