import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const RELEASE = "evidence";
const files = process.argv.slice(2);
if (files.length === 0) {
	console.error("usage: node .agents/skills/record-evidence/scripts/upload.ts <video or screenshot>...");
	process.exit(2);
}
const missing = files.filter((file) => !existsSync(file));
if (missing.length > 0) {
	console.error(`Not found: ${missing.join(", ")}`);
	process.exit(1);
}

const run = (command: string, args: string[]) => execFileSync(command, args, { encoding: "utf8" }).trim();
const repo = run("gh", ["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]);
const branch = run("git", ["rev-parse", "--abbrev-ref", "HEAD"]).replace(/[^A-Za-z0-9._-]+/g, "-");

if (spawnSync("gh", ["release", "view", RELEASE], { stdio: "ignore" }).status !== 0)
	run("gh", [
		"release",
		"create",
		RELEASE,
		"--prerelease",
		"--latest=false",
		"--title",
		"PR evidence",
		"--notes",
		"Recordings and screenshots linked from pull requests, uploaded by the record-evidence skill. Not a release.",
	]);

const staging = mkdtempSync(join(tmpdir(), "bots-evidence-"));
try {
	for (const file of files) {
		const name = `${branch}-${basename(file)}`;
		const staged = join(staging, name);
		copyFileSync(file, staged);
		run("gh", ["release", "upload", RELEASE, staged, "--clobber"]);
		const url = `https://github.com/${repo}/releases/download/${RELEASE}/${encodeURIComponent(name)}`;
		console.log(/\.(png|jpe?g|gif|webp)$/i.test(name) ? `![${basename(file)}](${url})` : `[${basename(file)}](${url})`);
	}
} finally {
	rmSync(staging, { recursive: true, force: true });
}
