import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SECTIONS = ["Why", "What changed", "Blast radius", "Verification"];
const VERIFICATION_MIN = 40;
const EVIDENCE = [/^```/m, /!\[[^\]]*\]\(https?:\/\//, /https?:\/\/\S+/];
const SCREENS = [
	/^packages\/ui\/src\//,
	/^apps\/web\/(src|public)\//,
	/^apps\/web\/index\.html$/,
	/^apps\/desktop\/src\/renderer\//,
];
const NOT_SCREENS = /(\.test\.[cm]?[jt]sx?|\.d\.ts)$/;
const VIDEO = [
	/https:\/\/github\.com\/user-attachments\/assets\/[\w-]+/,
	/https:\/\/\S+\.(mp4|webm|mov)(?=[\s)"'>\]]|$)/im,
];

export const screenFiles = (changed: string[]): string[] =>
	changed.filter((path) => SCREENS.some((pattern) => pattern.test(path)) && !NOT_SCREENS.test(path));

const section = (body: string, name: string): string | undefined => {
	const parts = body.split(new RegExp(`^## ${name.replace(/ /g, "[ \\t]+")}[ \\t]*$`, "im"));
	if (parts.length < 2) return undefined;
	return parts[1]
		.split(/^## /m)[0]
		.replace(/<!--[\s\S]*?-->/g, "")
		.trim();
};

export const checkDescription = (rawBody: string, changed: string[]): string[] => {
	const body = rawBody.replace(/\r\n/g, "\n");
	const failures: string[] = [];
	for (const name of SECTIONS) {
		const text = section(body, name);
		if (!text)
			failures.push(
				`\`## ${name}\` is ${text === undefined ? "missing" : "empty"}; the PR template lists what it holds.`,
			);
	}
	const verification = section(body, "Verification") ?? "";
	if (verification && verification.length < VERIFICATION_MIN)
		failures.push(`\`## Verification\` has only "${verification}": paste the commands you ran with their output.`);
	else if (verification && !EVIDENCE.some((pattern) => pattern.test(verification)))
		failures.push(
			"`## Verification` describes checks but shows none: paste command output in a ``` block, or link the uploaded screenshots and recordings.",
		);
	const screens = screenFiles(changed);
	const video = section(body, "Video") ?? "";
	if (screens.length > 0 && !VIDEO.some((pattern) => pattern.test(video)))
		failures.push(
			[
				`This PR changes what users see (${screens.slice(0, 3).join(", ")}${screens.length > 3 ? ", ..." : ""}), so \`## Video\` must link an uploaded recording of it.`,
				"Record it with the record-evidence skill and upload it with",
				"`node .agents/skills/record-evidence/scripts/upload.ts <video>`, or drag the file into the section on GitHub.",
				"A local path (.verify/...) does not count: a reviewer cannot open it.",
			].join("\n"),
		);
	return failures;
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const [flag, range] = process.argv.slice(2);
	const changed =
		flag === "--changed" && range
			? execFileSync("git", ["diff", "--name-only", range], { encoding: "utf8" }).split(/\r?\n/).filter(Boolean)
			: [];
	const failures = checkDescription(process.env.PR_BODY ?? "", changed);
	if (failures.length > 0) {
		console.error(failures.map((failure) => `PR description: ${failure}`).join("\n"));
		process.exit(1);
	}
	console.log(`PR description holds its sections and evidence (${changed.length} changed files checked for screens).`);
}
