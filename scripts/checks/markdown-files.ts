// Markdown is where agents put what they could not make the code say: plans, summaries, notes beside the code. Nothing
// reads those files again, and they go stale. Markdown belongs in docs/ (help pages and records) and .agents/skills/
// (procedures an agent loads when it needs them); anything else is one of the files listed here.
// The index is read, so a file is caught once it is staged (pre-commit) and on every commit (CI).
// Usage: node scripts/checks/markdown-files.ts
import { execFileSync } from "node:child_process";

const FOLDERS = ["docs/", ".agents/skills/", ".claude/skills/"];
const FILES = new Set([
	"AGENTS.md",
	"CLAUDE.md",
	"README.md",
	"THIRD-PARTY-NOTICES.md",
	".github/pull_request_template.md",
	"apps/cli/README.md",
	"apps/desktop/README.md",
	"apps/evals/README.md",
	"apps/evals/pending/README.md",
	"infra/README.md",
	"infra/railway/README.md",
]);
const MARKDOWN = /\.(md|mdx|markdown)$/i;

const tracked = execFileSync("git", ["ls-files", "--cached", "-z"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
	.split("\0")
	.filter((path) => MARKDOWN.test(path));
const stray = tracked.filter((path) => !FILES.has(path) && !FOLDERS.some((folder) => path.startsWith(folder)));

if (stray.length > 0) {
	console.error(
		[
			"Markdown files outside docs/ and .agents/skills/:",
			...stray.map((path) => `  ${path}`),
			"Remove each one and put what it says where it will be read again:",
			"  - a rule agents must follow: a check in scripts/checks/ or a lint rule whose error names the fix",
			"  - a procedure an agent runs: a skill in .agents/skills/ (then `bun run sync:skills`)",
			"  - help for users or a record of how the system works: docs/",
			"  - a plan, summary or report of a change: the PR description",
			"  - what code does: names, types and tests in the code itself",
			"A file that truly belongs at its path is added to FILES in scripts/checks/markdown-files.ts, in a reviewed change.",
		].join("\n"),
	);
	process.exit(1);
}
console.log(`Markdown only in docs/, the skills and ${FILES.size} listed files (${tracked.length} files).`);
