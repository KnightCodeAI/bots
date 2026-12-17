import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..", "..");

interface WorkspacePackage {
	name: string;
	dir: string;
}

function testWorkspaces(): WorkspacePackage[] {
	const found: WorkspacePackage[] = [];
	for (const group of ["apps", "packages"]) {
		const base = join(root, group);
		for (const entry of readdirSync(base, { withFileTypes: true })) {
			if (!entry.isDirectory()) continue;
			const manifestPath = join(base, entry.name, "package.json");
			if (!existsSync(manifestPath)) continue;
			const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
				name?: string;
				scripts?: Record<string, string>;
			};
			if (manifest.name && manifest.scripts?.test?.trim()) {
				found.push({ name: manifest.name, dir: `${group}/${entry.name}` });
			}
		}
	}
	return found.sort((a, b) => a.name.localeCompare(b.name));
}

function parseJobs(workflow: string): Map<string, string> {
	const jobs = new Map<string, string>();
	const jobsSection = workflow.split(/^jobs:\r?\n/m)[1];
	if (!jobsSection) return jobs;
	const lines = jobsSection.split(/\r?\n/);
	let current: string | undefined;
	let buffer: string[] = [];
	for (const line of lines) {
		const match = /^ {2}([a-zA-Z0-9_-]+):\s*$/.exec(line);
		if (match) {
			if (current) jobs.set(current, buffer.join("\n"));
			current = match[1];
			buffer = [];
		} else if (current) {
			buffer.push(line);
		}
	}
	if (current) jobs.set(current, buffer.join("\n"));
	return jobs;
}

function coveredByJob(body: string, byDir: Map<string, string>, allNames: Set<string>): Set<string> {
	const covered = new Set<string>();
	for (const step of body.split(/^\s*-\s+name:/m)) {
		if (!/\b(?:vitest|test)\b/.test(step)) continue;
		if (/\bbun run test\b/.test(step)) {
			for (const name of allNames) covered.add(name);
		}
		for (const match of step.matchAll(/--filter\s+['"](@heygofer\/[^'"]+)['"]/g)) {
			covered.add(match[1]!);
		}
		for (const match of step.matchAll(/working-directory:\s*(\S+)/g)) {
			const pkg = byDir.get(match[1]!);
			if (pkg) covered.add(pkg);
		}
	}
	return covered;
}

const workspaces = testWorkspaces();
const byDir = new Map(workspaces.map((item) => [item.dir, item.name]));
const expected = new Set(workspaces.map((item) => item.name));
const workflow = readFileSync(join(root, ".github", "workflows", "ci.yml"), "utf8");
const jobs = parseJobs(workflow);

const linuxCovered = new Set<string>();
for (const [name, body] of jobs) {
	if (!name.startsWith("test-")) continue;
	for (const pkg of coveredByJob(body, byDir, expected)) linuxCovered.add(pkg);
}

const windowsBody = jobs.get("windows") ?? "";
const windowsCovered = coveredByJob(windowsBody, byDir, expected);

const problems: string[] = [];
for (const pkg of expected) {
	if (!linuxCovered.has(pkg)) {
		problems.push(`Linux CI test-* jobs do not run ${pkg}; add it to .github/workflows/ci.yml.`);
	}
	if (!windowsCovered.has(pkg)) {
		problems.push(`Windows CI job does not run ${pkg}; add it to the windows job in .github/workflows/ci.yml.`);
	}
}
for (const pkg of linuxCovered) {
	if (!expected.has(pkg)) {
		problems.push(`Linux CI test-* jobs reference ${pkg}, which has no workspace test script.`);
	}
}
for (const pkg of windowsCovered) {
	if (!expected.has(pkg)) {
		problems.push(`Windows CI job references ${pkg}, which has no workspace test script.`);
	}
}

if (problems.length > 0) {
	console.error(problems.join("\n"));
	process.exit(1);
}
console.log(`CI test coverage matches all ${expected.size} workspaces with test scripts (Linux and Windows).`);
