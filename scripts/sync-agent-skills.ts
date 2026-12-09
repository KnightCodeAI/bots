// scripts/sync-agent-skills.ts — `.agents/skills` is the source; `.claude/skills` is a copy for Claude Code.
// `--check` exits 1 when the copy differs, so CI catches an edit made on one side only.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = join(import.meta.dirname, "..");
const source = join(root, ".agents", "skills");
const mirror = join(root, ".claude", "skills");

function files(dir: string): Map<string, string> {
	const out = new Map<string, string>();
	if (!existsSync(dir)) return out;
	const walk = (current: string) => {
		for (const name of readdirSync(current)) {
			const path = join(current, name);
			if (statSync(path).isDirectory()) walk(path);
			else out.set(relative(dir, path).split("\\").join("/"), readFileSync(path, "utf8").replace(/\r\n/g, "\n"));
		}
	};
	walk(dir);
	return out;
}

const want = files(source);
const have = files(mirror);
const drift = [
	...[...want].filter(([path, text]) => have.get(path) !== text).map(([path]) => path),
	...[...have.keys()].filter((path) => !want.has(path)),
];

if (process.argv.includes("--check")) {
	if (drift.length > 0) {
		console.error(`.claude/skills is out of date with .agents/skills: ${drift.join(", ")}`);
		console.error("Edit the skill under .agents/skills, then run `bun run sync:skills`.");
		process.exit(1);
	}
	console.log(`.claude/skills matches .agents/skills (${want.size} files).`);
} else {
	rmSync(mirror, { recursive: true, force: true });
	cpSync(source, mirror, { recursive: true });
	console.log(`Copied ${want.size} files from .agents/skills to .claude/skills.`);
}
