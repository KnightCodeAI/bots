// scripts/checks/lint.ts — oxlint (.oxlintrc.json) over the repo, against a frozen baseline of existing findings.
// A file may not gain findings of a rule beyond its baseline count, and the baseline only ever goes down:
// `bun run lint` checks; after fixing findings, `bun run lint:update` lowers the counts and refuses while any finding
// is new. A file moved since main keeps its counts (git's rename detection). `--freeze` is only for introducing a
// rule: it records today's findings of every rule as the new baseline. Rules in UNBASELINED were brought to zero
// and stay there: the baseline never holds them, so each finding of theirs fails at once.
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

type Diagnostic = {
	code: string;
	message: string;
	help?: string;
	filename: string;
	labels: { span: { line: number; column: number } }[];
};
type Counts = Record<string, Record<string, number>>;

/** Rules with no frozen findings, ever: Bots' own rules and React's rules for effects, refs and render purity. */
const UNBASELINED = ["bots(", "react(", "react-hooks("];
const unbaselined = (rule: string) => UNBASELINED.some((prefix) => rule.startsWith(prefix));

const root = join(import.meta.dirname, "..", "..");
const baselinePath = join(import.meta.dirname, "lint-baseline.json");
const oxlint = join(dirname(createRequire(import.meta.url).resolve("oxlint/package.json")), "bin", "oxlint");

const run = spawnSync(process.execPath, [oxlint, "--format", "json"], {
	cwd: root,
	encoding: "utf8",
	maxBuffer: 256 * 1024 * 1024,
});
if (run.error || !run.stdout.trimStart().startsWith("{")) {
	console.error(run.error ?? run.stderr ?? run.stdout);
	process.exit(2);
}
const diagnostics = (JSON.parse(run.stdout) as { diagnostics: Diagnostic[] }).diagnostics.map((d) => ({
	...d,
	filename: d.filename.split("\\").join("/"),
}));

const current: Counts = {};
for (const d of diagnostics) {
	const rules = (current[d.filename] ??= {});
	rules[d.code] = (rules[d.code] ?? 0) + 1;
}

const sorted = (counts: Counts): Counts =>
	Object.fromEntries(
		Object.keys(counts)
			.filter((file) => Object.keys(counts[file]).length > 0)
			.sort()
			.map((file) => [file, Object.fromEntries(Object.entries(counts[file]).sort(([a], [b]) => a.localeCompare(b)))]),
	);
const write = (counts: Counts) => writeFileSync(baselinePath, `${JSON.stringify(sorted(counts), null, "\t")}\n`);

if (process.argv.includes("--freeze")) {
	write(
		Object.fromEntries(
			Object.entries(current).map(([file, rules]) => [
				file,
				Object.fromEntries(Object.entries(rules).filter(([rule]) => !unbaselined(rule))),
			]),
		),
	);
	console.log(`Baseline frozen: ${diagnostics.length} findings in ${Object.keys(current).length} files.`);
	process.exit(0);
}

/** Files renamed since the merge base with main, old path to new path. */
function renames(): Map<string, string> {
	const git = (...args: string[]) =>
		execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
	let base = "HEAD";
	try {
		base = git("merge-base", "HEAD", "origin/main").trim();
	} catch {}
	const moved = new Map<string, string>();
	for (const line of git("diff", "-M", "--name-status", "--diff-filter=R", base).split("\n")) {
		const [status, from, to] = line.split("\t");
		if (status?.startsWith("R") && from && to) moved.set(from, to);
	}
	return moved;
}

const baseline: Counts = {};
const moved = renames();
const frozen = JSON.parse(readFileSync(baselinePath, "utf8")) as Counts;
const smuggled = Object.entries(frozen).flatMap(([file, rules]) =>
	Object.keys(rules)
		.filter(unbaselined)
		.map((rule) => `${file}: ${rule}`),
);
if (smuggled.length > 0) {
	console.error(
		`The baseline holds findings of rules it never takes (${UNBASELINED.join(", ")}). Remove them from ` +
			`scripts/checks/lint-baseline.json and fix the code; each rule's message says how.\n${smuggled.join("\n")}`,
	);
	process.exit(1);
}
for (const [file, rules] of Object.entries(frozen)) {
	const target = moved.get(file) ?? file;
	const into = (baseline[target] ??= {});
	for (const [rule, count] of Object.entries(rules)) into[rule] = (into[rule] ?? 0) + count;
}

const added: string[] = [];
const fixed: string[] = [];
const lowered: Counts = {};
for (const file of new Set([...Object.keys(current), ...Object.keys(baseline)])) {
	for (const rule of new Set([...Object.keys(current[file] ?? {}), ...Object.keys(baseline[file] ?? {})])) {
		const now = current[file]?.[rule] ?? 0;
		const before = baseline[file]?.[rule] ?? 0;
		if (Math.min(now, before) > 0) (lowered[file] ??= {})[rule] = Math.min(now, before);
		if (now > before) {
			const note = before > 0 ? ` (${before} existed before; one of these is new)` : "";
			added.push(`${file}: ${now - before} new ${rule}${note}`);
			for (const d of diagnostics.filter((d) => d.filename === file && d.code === rule)) {
				const { line, column } = d.labels[0]?.span ?? { line: 0, column: 0 };
				added.push(`  ${file}:${line}:${column} ${d.message}${d.help ? `\n    ${d.help}` : ""}`);
			}
		} else if (now < before) fixed.push(`${file}: ${before - now} fewer ${rule}`);
	}
}

const totals = new Map<string, number>();
for (const rules of Object.values(baseline))
	for (const [rule, count] of Object.entries(rules)) totals.set(rule, (totals.get(rule) ?? 0) + count);
const table = [...totals].sort(([, a], [, b]) => b - a).map(([rule, count]) => `| ${rule} | ${count} |`);
if (process.env.GITHUB_STEP_SUMMARY)
	appendFileSync(
		process.env.GITHUB_STEP_SUMMARY,
		`### Frozen lint findings left to clean up\n\n| Rule | Count |\n| --- | --- |\n${table.join("\n")}\n`,
	);

if (added.length > 0) {
	console.error(`New lint findings. Fix them; the baseline never takes new ones.\n${added.join("\n")}`);
	process.exit(1);
}
if (process.argv.includes("--update")) {
	write(lowered);
	console.log(`Baseline lowered: ${fixed.length} counts went down.`);
	process.exit(0);
}
if (fixed.length > 0) {
	console.error(`Findings were fixed. Run \`bun run lint:update\` to lower the baseline.\n${fixed.join("\n")}`);
	process.exit(1);
}
console.log(`No new lint findings (${diagnostics.length} in the baseline).`);
