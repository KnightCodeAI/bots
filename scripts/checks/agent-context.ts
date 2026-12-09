// Every agent session loads AGENTS.md and each skill's description before it reads a line of code, so that prose has
// a budget. A rule that can be checked belongs in a check (see "Rules the repo enforces" in AGENTS.md), and a
// procedure belongs in a skill body, which loads only when used. Raising a number here is a reviewed decision.
// Usage: node scripts/checks/agent-context.ts
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT_FILE_BYTES = 13_000;
const DESCRIPTION_BYTES = 400;

const root = join(import.meta.dirname, "..", "..");
const problems: string[] = [];
const agents = Buffer.byteLength(readFileSync(join(root, "AGENTS.md"), "utf8"));
if (agents > ROOT_FILE_BYTES)
	problems.push(
		`AGENTS.md is ${agents} bytes, over its ${ROOT_FILE_BYTES}: turn a rule into a check, or move a procedure into a skill.`,
	);
const claude = readFileSync(join(root, "CLAUDE.md"), "utf8").trim();
if (claude !== "@AGENTS.md") problems.push("CLAUDE.md must be only `@AGENTS.md`, so every agent reads the same rules.");

const skills = join(root, ".agents", "skills");
for (const name of readdirSync(skills)) {
	const text = readFileSync(join(skills, name, "SKILL.md"), "utf8");
	const description = /^description:\s*(.*)$/m.exec(text)?.[1] ?? "";
	if (!/^name:\s*\S/m.test(text) || !description)
		problems.push(`${name}/SKILL.md needs a name and a description in its frontmatter.`);
	if (Buffer.byteLength(description) > DESCRIPTION_BYTES)
		problems.push(
			`${name}/SKILL.md's description is ${Buffer.byteLength(description)} bytes, over ${DESCRIPTION_BYTES}: say when to use it, not how.`,
		);
}

if (problems.length > 0) {
	console.error(problems.join("\n"));
	process.exit(1);
}
console.log(`Agent context within budget: AGENTS.md ${agents}/${ROOT_FILE_BYTES} bytes.`);
