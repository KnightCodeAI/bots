import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

type Span = { offset: number; length: number; line: number; column: number };
type Comment = Span & { file: string };
const DELETED = new Set(["tautology", "stale", "excuse", "decision"]);
const USAGE = `Usage, from the repository root:
  node --experimental-strip-types .agents/skills/delete-comment/scripts/comments.ts list [paths...]      every comment with the code after it
  node --experimental-strip-types .agents/skills/delete-comment/scripts/comments.ts delete <plan.tsv>    delete the comments a plan sorts
  node --experimental-strip-types .agents/skills/delete-comment/scripts/comments.ts estimate [paths...]  lines shed if every comment went
A plan line is "<file>:<line>:<column>\\t<tautology|stale|excuse|decision|keep>[\\t<note>]", as list prints the id.`;

const root = join(import.meta.dirname, "..", "..", "..", "..");
const oxlint = join(dirname(createRequire(import.meta.url).resolve("oxlint/package.json")), "bin", "oxlint");

function lint(paths: string[]): { code: string; filename: string; labels: { span: Span }[] }[] {
	if (paths.length > 100) return [...lint(paths.slice(0, 100)), ...lint(paths.slice(100))];
	const run = spawnSync(process.execPath, [oxlint, "--format", "json", ...paths], {
		cwd: root,
		encoding: "utf8",
		maxBuffer: 512 * 1024 * 1024,
	});
	if (run.error || !run.stdout.trimStart().startsWith("{")) throw run.error ?? new Error(run.stderr || run.stdout);
	return JSON.parse(run.stdout).diagnostics;
}

function comments(paths: string[]): Map<string, Comment[]> {
	const byFile = new Map<string, Comment[]>();
	for (const d of lint(paths)) {
		if (d.code !== "bots(no-comments)") continue;
		const file = d.filename.split("\\").join("/");
		const list = byFile.get(file) ?? [];
		list.push({ file, ...d.labels[0].span });
		byFile.set(file, list);
	}
	return byFile;
}

const id = (c: Comment) => `${c.file}:${c.line}:${c.column}`;
const isBlank = (s: string) => s.trim() === "";

function remove(source: string, doomed: Comment[]): string {
	let buf: Buffer = Buffer.from(source, "utf8");
	for (const c of [...doomed].sort((a, b) => b.offset - a.offset)) {
		let start = c.offset;
		let end = c.offset + c.length;
		const text = buf.subarray(start, end).toString();
		if (!text.startsWith("//") && !text.startsWith("/*")) throw new Error(`${id(c)} is not a comment: ${text}`);
		const lineStart = start === 0 ? 0 : buf.lastIndexOf(10, start - 1) + 1;
		const lineEndAt = () => {
			const at = buf.indexOf(10, end);
			return at === -1 ? buf.length : at;
		};
		let before = buf.subarray(lineStart, start).toString();
		let after = buf.subarray(end, lineEndAt()).toString();
		if (/\.[jt]sx$/.test(c.file) && before.endsWith("{") && after.startsWith("}")) {
			start -= 1;
			end += 1;
			before = buf.subarray(lineStart, start).toString();
			after = buf.subarray(end, lineEndAt()).toString();
		}
		if (isBlank(before) && isBlank(after)) {
			const lineEnd = lineEndAt();
			buf = Buffer.concat([buf.subarray(0, lineStart), buf.subarray(Math.min(lineEnd + 1, buf.length))]);
			buf = collapseBlankLines(buf, lineStart);
		} else if (isBlank(after)) {
			start = lineStart + Buffer.byteLength(before.trimEnd());
			buf = Buffer.concat([buf.subarray(0, start), buf.subarray(end)]);
		} else {
			end += Buffer.byteLength(after) - Buffer.byteLength(after.trimStart());
			const glue = /[\w$]$/.test(before) && /^[\w$]/.test(after.trimStart()) ? " " : "";
			buf = Buffer.concat([buf.subarray(0, start), Buffer.from(glue), buf.subarray(end)]);
		}
	}
	return buf.toString("utf8");
}

function collapseBlankLines(buf: Buffer, at: number): Buffer {
	const prevEnd = at - 1;
	const prevStart = prevEnd <= 0 ? 0 : buf.lastIndexOf(10, prevEnd - 1) + 1;
	const prev = at === 0 ? undefined : buf.subarray(prevStart, prevEnd).toString();
	const nextEndAt = buf.indexOf(10, at);
	const nextEnd = nextEndAt === -1 ? buf.length : nextEndAt;
	const next = at >= buf.length ? undefined : buf.subarray(at, nextEnd).toString();
	const dropNext = () => Buffer.concat([buf.subarray(0, at), buf.subarray(Math.min(nextEnd + 1, buf.length))]);
	const dropPrev = () => Buffer.concat([buf.subarray(0, prevStart), buf.subarray(at)]);
	if (prev !== undefined && next !== undefined && /\{\s*$/.test(prev) && /^\s*\}/.test(next)) {
		const joined = `${prev.trimEnd()}${next.trimStart()}`;
		return Buffer.concat([buf.subarray(0, prevStart), Buffer.from(joined), buf.subarray(nextEnd)]);
	}
	if (next !== undefined && isBlank(next) && (prev === undefined || isBlank(prev) || /[{([]\s*$/.test(prev)))
		return dropNext();
	if (prev !== undefined && isBlank(prev) && (next === undefined || /^\s*[})\]]/.test(next))) return dropPrev();
	return buf;
}

const lineCount = (s: string) => s.split("\n").length;
const [command, ...args] = process.argv.slice(2);

if (command === "list") {
	for (const [file, list] of comments(args)) {
		const source = readFileSync(join(root, file));
		for (const c of list) {
			const text = source.subarray(c.offset, c.offset + c.length).toString();
			const tail = source
				.subarray(c.offset + c.length)
				.toString()
				.split("\n")
				.slice(0, 4)
				.join("\n");
			console.log(`=== ${id(c)}\n${text}${tail}\n`);
		}
	}
} else if (command === "delete" && args[0]) {
	const plan = new Map<string, string>();
	for (const line of readFileSync(args[0], "utf8").split(/\r?\n/)) {
		const [key, category] = line.split("\t");
		if (!key?.trim()) continue;
		if (!DELETED.has(category) && category !== "keep") throw new Error(`Unknown category in plan: ${line}`);
		plan.set(key.trim(), category);
	}
	const files = [...new Set([...plan.keys()].map((key) => key.replace(/:\d+:\d+$/, "")))];
	const found = comments(files);
	const tally: Record<string, number> = {};
	let shed = 0;
	for (const [file, list] of found) {
		const doomed = list.filter((c) => DELETED.has(plan.get(id(c)) ?? ""));
		if (doomed.length === 0) continue;
		const before = readFileSync(join(root, file), "utf8");
		const after = remove(before, doomed);
		shed += lineCount(before) - lineCount(after);
		writeFileSync(join(root, file), after);
		for (const c of doomed) tally[plan.get(id(c))!] = (tally[plan.get(id(c))!] ?? 0) + 1;
	}
	const known = new Set([...found.values()].flat().map(id));
	const stale = [...plan.keys()].filter((key) => !known.has(key));
	console.log(JSON.stringify({ deleted: tally, linesShed: shed, notFound: stale }, null, "\t"));
} else if (command === "estimate") {
	let total = 0;
	let shed = 0;
	let files = 0;
	for (const [file, list] of comments(args)) {
		const before = readFileSync(join(root, file), "utf8");
		total += list.length;
		shed += lineCount(before) - lineCount(remove(before, list));
		files++;
	}
	console.log(JSON.stringify({ comments: total, files, linesShed: shed }));
} else {
	console.error(USAGE);
	process.exit(1);
}
