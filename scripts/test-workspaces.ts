import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";

declare const Bun: {
	Glob: new (pattern: string) => { scanSync(): Iterable<string> };
	spawnSync(
		cmd: string[],
		options: { cwd: string; stdio: ["inherit", "inherit", "inherit"] },
	): { exitCode: number | null };
};

const { values } = parseArgs({ options: { exclude: { type: "string", multiple: true }, engine: { type: "boolean" } } });
const excluded = new Set(values.exclude);

const { workspaces } = JSON.parse(readFileSync("package.json", "utf8")) as { workspaces: string[] };
const tested = workspaces
	.filter((pattern) => values.engine || !pattern.startsWith("vendor/"))
	.flatMap((pattern) => [...new Bun.Glob(`${pattern}/package.json`).scanSync()])
	.filter((manifest) => JSON.parse(readFileSync(manifest, "utf8")).scripts?.test)
	.map((manifest) => dirname(manifest).replaceAll("\\", "/"))
	.sort();
const unknown = [...excluded].filter((dir) => !tested.includes(dir));
if (unknown.length > 0) throw new Error(`--exclude names no workspace with tests: ${unknown.join(", ")}`);
const dirs = tested.filter((dir) => !excluded.has(dir));

const failed: string[] = [];
for (const dir of dirs) {
	console.log(`\n=== ${dir}`);
	const { exitCode } = Bun.spawnSync([process.execPath, "run", "test"], {
		cwd: dir,
		stdio: ["inherit", "inherit", "inherit"],
	});
	if (exitCode !== 0) failed.push(dir);
}
if (failed.length > 0) {
	console.error(`\nFailed: ${failed.join(", ")}`);
	process.exit(1);
}
