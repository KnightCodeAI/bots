// Records the journey a PR names in a ```journey block under `## Video`: driver commands, one per line, as in
// `goto bots/analyst` or `click --role button --name "Connect apps"`. The video holds only those steps, so it shows
// what the PR changed rather than the app as it already was. CI's `pr-video` workflow runs it on every PR; run it
// yourself to see the same video before you push: `node .agents/skills/record-evidence/scripts/journey.ts body.md out.webm`.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const [source, out] = process.argv.slice(2);
if (!source || !out) {
	console.error("usage: journey.ts <pr-body.md> <out.webm>");
	process.exit(2);
}

// The description is untrusted (a fork's PR writes it), so it may only drive the page: no start, stop or file writes.
const STEPS = new Set(["goto", "click", "fill", "press", "wait"]);
const video =
	readFileSync(source, "utf8")
		.replace(/\r\n/g, "\n")
		.replace(/<!--[\s\S]*?-->/g, "")
		.split(/^## Video[ \t]*$/m)[1]
		?.split(/^## /m)[0] ?? "";
const block = /^```journey[ \t]*\n([\s\S]*?)^```/m.exec(video)?.[1];
if (!block) {
	console.log("No ```journey block under ## Video: nothing to record.");
	process.exit(0);
}
const steps = block
	.split("\n")
	.map((line) => line.trim())
	.filter((line) => line && !line.startsWith("#"))
	.map((line) => {
		const args = [...line.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3]);
		if (args[0] === "drive") args.shift();
		if (!STEPS.has(args[0])) {
			console.error(`"${line}": a journey step is one of ${[...STEPS].join(", ")}.`);
			process.exit(1);
		}
		return args;
	});

const driver = join(import.meta.dirname, "..", "..", "verify-bots", "scripts", "drive.ts");
const drive = (args: string[]) => execFileSync(process.execPath, [driver, ...args], { stdio: "inherit" });
// A first `goto` opens the app on that page before recording, so the video starts on the changed screen, not on
// the home page and a blank frame while it navigates.
const first = steps[0]?.[0] === "goto" ? steps.shift()?.[1] : undefined;
drive(first ? ["start", "--path", first] : ["start"]);
try {
	drive(["record", "start", out]);
	for (const step of steps) drive(step);
	drive(["record", "stop"]);
} finally {
	drive(["stop"]);
}
