// scripts/checks/commit-message.ts — commit subjects and PR titles read `type(bots): message`, and neither commits nor
// PR descriptions carry AI attribution, and a PR description carries evidence under `## Verification`.
// `<file>`: one commit message (the husky commit-msg hook). `--range <a>..<b>`: every commit in the range.
// `--body-env <NAME>`: a PR description in that environment variable. `--title-env <NAME>`: a PR title.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

/** Coding agents and assistants whose names mark an attribution line. */
const AGENTS =
	"claude|anthropic|openai|chatgpt|codex|copilot|cursor|gemini|devin|windsurf|codeium|kiro|aider|cline|roo ?code|" +
	"tabnine|cody|jules|amazon q|qodo|ampcode|opencode|knightcode";
const ATTRIBUTION = [
	new RegExp(`^co-authored-by:.*\\b(${AGENTS})\\b`, "im"),
	/^co-authored-by:.*\b(noreply@anthropic\.com|noreply@aider\.chat|cursoragent@cursor\.com)/im,
	new RegExp(`(generated|written) (with|by|using) \\W*\\[?(${AGENTS}|an? ai)\\b`, "i"),
	/\u{1F916}/u,
];
/** A PR's evidence section: at least this many characters once template comments are removed. */
const VERIFICATION_MIN = 40;
const SUBJECT = /^(feat|fix|docs|refactor|chore|test)\(bots\): \S/;
/** Subjects git writes itself. */
const GENERATED_SUBJECT = /^(Merge |Revert ")/;
/** Subjects of commits meant to be squashed away before merge; only the local hook accepts them. */
const AUTOSQUASH_SUBJECT = /^(fixup|squash|amend)! /;
/** Below this line git appends the diff of `git commit -v`; it is not part of the message. */
const SCISSORS = /^# -+ >8 -+$/m;

type Source = { label: string; text: string; subject: boolean; autosquash?: boolean; body?: boolean };

const args = process.argv.slice(2);
const sources: Source[] = [];
if (args[0] === "--range") {
	const log = execFileSync("git", ["log", "--format=%H%x00%B%x01", args[1]], { encoding: "utf8" });
	for (const entry of log.split("\x01")) {
		const [sha, body] = entry.trim().split("\x00");
		if (sha) sources.push({ label: `commit ${sha.slice(0, 10)}`, text: body ?? "", subject: true });
	}
} else if (args[0] === "--body-env") {
	sources.push({ label: "PR description", text: process.env[args[1]] ?? "", subject: false, body: true });
} else if (args[0] === "--title-env") {
	sources.push({ label: "PR title", text: process.env[args[1]] ?? "", subject: true });
} else if (args[0]) {
	const raw = readFileSync(args[0], "utf8").replace(/\r\n/g, "\n");
	const message = raw.split(SCISSORS)[0].replace(/^#.*$/gm, "").trim();
	sources.push({ label: "commit message", text: message, subject: true, autosquash: true });
} else {
	console.error("usage: commit-message.ts <file> | --range <a>..<b> | --body-env <NAME> | --title-env <NAME>");
	process.exit(2);
}

const failures: string[] = [];
for (const { label, text, subject, autosquash, body } of sources) {
	if (body) {
		const section =
			text
				.replace(/\r\n/g, "\n")
				.split(/^## Verification[ \t]*$/m)[1]
				?.split(/^## /m)[0] ?? "";
		const evidence = section.replace(/<!--[\s\S]*?-->/g, "").trim();
		if (evidence.length < VERIFICATION_MIN)
			failures.push(
				`${label}: \`## Verification\` must hold the evidence a reviewer checks (commands and their output, screenshots, recordings); it has ${evidence ? `only "${evidence}"` : "nothing"}.`,
			);
	}
	for (const line of text.split("\n"))
		if (ATTRIBUTION.some((pattern) => pattern.test(line)))
			failures.push(
				`${label}: "${line.trim()}" is AI attribution, which this repository does not use. Remove the line.`,
			);
	const first = text.split("\n")[0]?.trim() ?? "";
	const accepted = GENERATED_SUBJECT.test(first) || (autosquash === true && AUTOSQUASH_SUBJECT.test(first));
	if (subject && !accepted && !SUBJECT.test(first))
		failures.push(
			`${label}: "${first}" must read \`type(bots): message\`, type one of feat, fix, docs, refactor, chore, test.`,
		);
}
if (failures.length > 0) {
	console.error(failures.join("\n"));
	process.exit(1);
}
