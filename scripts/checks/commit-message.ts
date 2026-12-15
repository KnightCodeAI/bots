import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const AGENTS =
	"claude|anthropic|openai|chatgpt|codex|copilot|cursor|gemini|devin|windsurf|codeium|kiro|aider|cline|roo ?code|" +
	"tabnine|cody|jules|amazon q|qodo|ampcode|opencode|knightcode";
const ATTRIBUTION = [
	new RegExp(`^co-authored-by:.*\\b(${AGENTS})\\b`, "im"),
	/^co-authored-by:.*\b(noreply@anthropic\.com|noreply@aider\.chat|cursoragent@cursor\.com)/im,
	new RegExp(`(generated|written) (with|by|using) \\W*\\[?(${AGENTS}|an? ai)\\b`, "i"),
	/\u{1F916}/u,
];
const SUBJECT = /^(feat|fix|docs|refactor|chore|test)\(heygofer\): \S/;
const LEGACY_SUBJECT = /^(feat|fix|docs|refactor|chore|test)\(bots\): \S/;
const GENERATED_SUBJECT = /^(Merge |Revert ")/;
const AUTOSQUASH_SUBJECT = /^(fixup|squash|amend)! /;
/** Below this line git appends the diff of `git commit -v`; it is not part of the message. */
const SCISSORS = /^# -+ >8 -+$/m;

type Source = { label: string; text: string; subject: boolean; autosquash?: boolean; history?: boolean };

const args = process.argv.slice(2);
const sources: Source[] = [];
if (args[0] === "--range") {
	const log = execFileSync("git", ["log", "--format=%H%x00%B%x01", args[1]], { encoding: "utf8" });
	for (const entry of log.split("\x01")) {
		const [sha, body] = entry.trim().split("\x00");
		if (sha) sources.push({ label: `commit ${sha.slice(0, 10)}`, text: body ?? "", subject: true, history: true });
	}
} else if (args[0] === "--body-env") {
	sources.push({ label: "PR description", text: process.env[args[1]] ?? "", subject: false });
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
for (const { label, text, subject, autosquash, history } of sources) {
	for (const line of text.split("\n"))
		if (ATTRIBUTION.some((pattern) => pattern.test(line)))
			failures.push(
				`${label}: "${line.trim()}" is AI attribution, which this repository does not use. Remove the line.`,
			);
	const first = text.split("\n")[0]?.trim() ?? "";
	const accepted =
		GENERATED_SUBJECT.test(first) ||
		(autosquash === true && AUTOSQUASH_SUBJECT.test(first)) ||
		(history === true && LEGACY_SUBJECT.test(first));
	if (subject && !accepted && !SUBJECT.test(first))
		failures.push(
			`${label}: "${first}" must read \`type(heygofer): message\`, type one of feat, fix, docs, refactor, chore, test.`,
		);
}
if (failures.length > 0) {
	console.error(failures.join("\n"));
	process.exit(1);
}
