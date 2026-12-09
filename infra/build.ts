// Builds the four Node entry points of the Bots image with esbuild: apps/api/dist/main.js,
// apps/worker/dist/main.js, infra/dist/migrate.js and infra/dist/supervisor.js. Run `prisma generate`
// (bots-db) first; the generated client is bundled like any other source. Run from the repo root:
// `node infra/build.ts`.
import { build } from "esbuild";
import { bundleOptions } from "./bundle.ts";

const entries = [
	{ entry: "apps/api/src/main.ts", out: "apps/api/dist/main.js" },
	{ entry: "apps/worker/src/main.ts", out: "apps/worker/dist/main.js" },
	{ entry: "infra/src/migrate.ts", out: "infra/dist/migrate.js" },
	{ entry: "infra/src/supervisor/main.ts", out: "infra/dist/supervisor.js" },
];

for (const { entry, out } of entries) {
	await build({ ...bundleOptions, entryPoints: [entry], outfile: out });
	console.info(`built ${out}`);
}
