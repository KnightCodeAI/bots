// The verify-bots skill is followed by hand, so nothing else notices when a command, app path or file it cites stops
// existing. This reads every Markdown file of the skill and checks each citation against the driver, the app's
// router and the tree. Run: node --test scripts/checks/verification-docs.test.ts
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { parseRoute } from "../../packages/ui/src/framework/routes.ts";

const root = join(import.meta.dirname, "..", "..");
const skill = join(root, ".agents", "skills", "verify-bots");
const driver = readFileSync(join(skill, "scripts", "drive.ts"), "utf8");
const verbs = new Set([...driver.matchAll(/^\t\tcase "([a-z]+)":/gm)].map((match) => match[1]));

const docs = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
		entry.isDirectory() ? docs(join(dir, entry.name)) : entry.name.endsWith(".md") ? [join(dir, entry.name)] : [],
	);
const cited = (pattern: RegExp) =>
	docs(skill).flatMap((file) =>
		[...readFileSync(file, "utf8").matchAll(pattern)].map((match) => ({
			file: file.slice(root.length + 1),
			value: match[1],
		})),
	);

test("the driver has commands to cite", () =>
	assert.ok(verbs.has("start") && verbs.has("stop"), [...verbs].join(", ")));

test("every driver command the skill cites exists", () => {
	const missing = cited(/drive\.ts ([a-z]+)/g).filter(({ value }) => !verbs.has(value));
	assert.deepEqual(missing, [], `Not a command of drive.ts (it has: ${[...verbs].join(", ")})`);
});

test("every app path the skill cites is a real screen", () => {
	const paths = [...cited(/drive\.ts goto ([\w/-]+)/g), ...cited(/--path ([\w/-]+)/g)].filter(
		({ value }) => !value.includes("<"),
	);
	assert.ok(paths.length > 0);
	const unknown = paths.filter(({ value }) => parseRoute(`/${value}`).name === "not-found");
	assert.deepEqual(unknown, [], "These paths open the not-found screen (see packages/ui/src/framework/routes.ts)");
});

test("every repository file the skill cites exists", () => {
	const files = cited(/`((?:apps|packages|infra|scripts|docs|\.github|\.agents)\/[\w./-]+?)`/g).filter(
		({ value }) => !value.includes("<"),
	);
	const missing = files.filter(({ value }) => !existsSync(join(root, value)));
	assert.deepEqual(missing, [], "Cited files that do not exist");
});

test("every UI feature folder is mapped or listed as not mapped yet, with a reason", () => {
	const featuresDir = join(skill, "features");
	const index = readFileSync(join(featuresDir, "README.md"), "utf8");
	const section = index.split(/^## UI feature folders$/m)[1]?.split(/^## /m)[0];
	assert.ok(section, "features/README.md has no `## UI feature folders` section");
	const entries = new Map<string, string>();
	for (const [, name, rest] of section.matchAll(/^- `([\w-]+)`: (.+)$/gm)) {
		assert.ok(!entries.has(name), `${name} is listed twice in features/README.md`);
		entries.set(name, rest);
	}
	const folders = readdirSync(join(root, "packages", "ui", "src", "features"), { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map((entry) => entry.name);
	const unlisted = folders.filter((name) => !entries.has(name));
	assert.deepEqual(unlisted, [], "Add these folders to `## UI feature folders` in features/README.md");
	const stale = [...entries.keys()].filter((name) => !folders.includes(name));
	assert.deepEqual(stale, [], "These listed folders no longer exist under packages/ui/src/features");
	const linked = new Set<string>();
	for (const [name, rest] of entries) {
		const links = [...rest.matchAll(/\]\(([\w-]+\.md)\)/g)].map((match) => match[1]);
		if (links.length === 0) {
			assert.match(rest, /^not mapped yet: \S.{8,}/, `${name}: link its feature files or say why it is not mapped yet`);
			continue;
		}
		for (const link of links) {
			assert.ok(existsSync(join(featuresDir, link)), `${name} links ${link}, which does not exist`);
			linked.add(link);
		}
	}
	const orphans = readdirSync(featuresDir).filter(
		(file) => file.endsWith(".md") && file !== "README.md" && !linked.has(file),
	);
	assert.deepEqual(orphans, [], "These feature files cover no UI folder in `## UI feature folders`");
});
