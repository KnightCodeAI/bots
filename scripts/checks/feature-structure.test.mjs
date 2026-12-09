// Holds the folder structure that tells a reader, from a file's path alone, what it may depend on. Run: node --test
// scripts/checks/feature-structure.test.mjs. Old violations are frozen in feature-structure.allowlist.json with a
// reason; anything new fails, and an entry whose violation is gone must be removed.
//
// - apps/desktop/src: main/, preload/ and renderer/ are separate processes. They share code only through shared/,
//   not even types, so main-process code can never be pulled into the renderer.
// - packages/ui/src: framework/ (navigation, platform, hooks) imports nothing of the app. client/ (the store, the
//   socket, uploads and sign-out) builds on framework/. primitives/ (controls, icons, tokens, the avatar)
//   build on framework/. shared/ holds what several features use and builds on those three. features/<name>/ builds
//   on all four and itself, never on another feature or on shell/.
//   shell/ composes the features. app.tsx and index.ts at the root wire everything. A feature draws its chat cards
//   from its reserved card.tsx, which the chat finds by name (shared/cards.ts), so cards need no cross-feature import.
// - packages/core/src: feature folders import each other in no cycle; a cycle is reported per import edge in it.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { extractImports } from "./bots-import-boundaries.test.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ALLOWLIST_FILE = "scripts/checks/feature-structure.allowlist.json";
const SOURCE = /\.(?:[cm]?[jt]sx?)$/;
const isTestCode = (file) => /(?:^|\/)(?:test|e2e)\//.test(file) || /\.(?:test|spec)\.[^/]+$/.test(file);

const DESKTOP = "apps/desktop/src/";
const UI = "packages/ui/src/";
const CORE = "packages/core/src/";

/** What each UI layer may import, besides itself. A feature may import only its own folder among the features. */
const UI_MAY_IMPORT = {
	framework: [],
	client: ["framework"],
	primitives: ["framework"],
	shared: ["framework", "client", "primitives"],
	features: ["framework", "client", "primitives", "shared"],
	shell: ["framework", "client", "primitives", "shared", "features"],
	root: ["framework", "client", "primitives", "shared", "features", "shell"],
};

function resolveRelative(file, specifier) {
	if (!specifier.startsWith(".")) return undefined;
	return path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier.split("?")[0]));
}

function desktopProcess(file) {
	return /^apps\/desktop\/src\/([^/]+)\//.exec(file)?.[1];
}

function uiLayer(file) {
	const rest = file.slice(UI.length);
	const [first, second] = rest.split("/");
	if (!rest.includes("/")) return { layer: "root", unit: "root" };
	if (first === "features") return { layer: "features", unit: `features/${second}` };
	return { layer: first in UI_MAY_IMPORT ? first : "unknown", unit: first };
}

function coreFolder(file) {
	return /^packages\/core\/src\/([^/]+)\//.exec(file)?.[1];
}

/** Every rule over a set of files: { file, specifier, reason }[]. `sources` maps a file to its text. */
export function findViolations(sources) {
	const found = [];
	const coreEdges = new Map();
	for (const [file, text] of Object.entries(sources)) {
		if (isTestCode(file)) continue;
		for (const { specifier } of extractImports(text)) {
			const target = resolveRelative(file, specifier);
			if (!target) continue;
			if (file.startsWith(DESKTOP) && target.startsWith(DESKTOP)) {
				const from = desktopProcess(file);
				const to = desktopProcess(target);
				if (from && to && from !== to && to !== "shared")
					found.push({
						file,
						specifier,
						reason: `desktop ${from}/ imports ${to}/: processes share code only through shared/, not even types`,
					});
			}
			if (file.startsWith(UI) && target.startsWith(UI)) {
				const from = uiLayer(file);
				const to = uiLayer(target);
				if (from.unit === to.unit) continue;
				if (from.layer === "unknown")
					found.push({
						file,
						specifier: "",
						reason: `ui folder ${from.unit}/ is not a layer: put it under framework, client, primitives, shared, features or shell`,
					});
				else if (from.layer === "features" && to.layer === "features")
					found.push({
						file,
						specifier,
						reason: `${from.unit} imports ${to.unit}: a feature never imports another feature; move what both need into framework/, client/, primitives/ or shared/`,
					});
				else if (!UI_MAY_IMPORT[from.layer].includes(to.layer))
					found.push({
						file,
						specifier,
						reason: `ui ${from.layer}/ may not import ${to.layer}/ (it may import ${UI_MAY_IMPORT[from.layer].join(", ") || "nothing of the app"})`,
					});
			}
			if (file.startsWith(CORE) && target.startsWith(CORE)) {
				const from = coreFolder(file);
				const to = coreFolder(target);
				if (from && to && from !== to) {
					if (!coreEdges.has(from)) coreEdges.set(from, new Map());
					if (!coreEdges.get(from).has(to)) coreEdges.get(from).set(to, file);
				}
			}
		}
	}
	for (const [from, targets] of coreEdges)
		for (const [to, file] of targets) {
			const back = pathBetween(coreEdges, to, from);
			if (back)
				found.push({
					file: `packages/core/src/${from}`,
					specifier: `packages/core/src/${to}`,
					reason: `core folders form a cycle: ${from}/ imports ${to}/ (${file}), and ${back.join("/ -> ")}/ leads back; give the shared piece one owner`,
				});
		}
	return found;
}

/** The folders from `start` to `goal` along import edges, or undefined when `goal` cannot be reached. */
function pathBetween(edges, start, goal) {
	const previous = new Map([[start, undefined]]);
	const queue = [start];
	while (queue.length > 0) {
		const folder = queue.shift();
		if (folder === goal) {
			const path = [];
			for (let at = goal; at !== undefined; at = previous.get(at)) path.unshift(at);
			return path;
		}
		for (const next of edges.get(folder)?.keys() ?? []) {
			if (previous.has(next)) continue;
			previous.set(next, folder);
			queue.push(next);
		}
	}
	return undefined;
}

function trackedSources() {
	const listed = execFileSync(
		"git",
		["ls-files", "--cached", "--others", "--exclude-standard", "--", DESKTOP, UI, CORE],
		{ cwd: root, encoding: "utf8" },
	);
	const files = listed.split("\n").filter((file) => SOURCE.test(file));
	return Object.fromEntries(files.map((file) => [file, readFileSync(path.join(root, file), "utf8")]));
}

const key = ({ file, specifier, reason }) => `${file} | ${specifier} | ${reason.split(":")[0]}`;

test("the folder structure holds", () => {
	const allowed = new Set(
		JSON.parse(readFileSync(path.join(root, ALLOWLIST_FILE), "utf8")).entries.map((entry) => entry.key),
	);
	const found = findViolations(trackedSources());
	const fresh = found.filter((violation) => !allowed.has(key(violation)));
	assert.deepEqual(
		fresh.map((violation) => `${key(violation)}\n    ${violation.reason}`),
		[],
		`New structure violations. Fix them, or (old code only) add each key to ${ALLOWLIST_FILE} with a reason.`,
	);
	const stale = [...allowed].filter((entry) => !found.some((violation) => key(violation) === entry));
	assert.deepEqual(stale, [], `Remove these ${ALLOWLIST_FILE} entries: the violations are gone.`);
});

const rule = (file, source) => findViolations({ [file]: source }).map((violation) => violation.reason);

test("desktop processes meet only through shared/, not even types", () => {
	assert.deepEqual(rule("apps/desktop/src/main/a.ts", 'import { x } from "../shared/host-protocol.ts";'), []);
	assert.match(
		rule("apps/desktop/src/renderer/a.ts", 'import type { X } from "../main/host.ts";')[0] ?? "",
		/not even types/,
	);
	assert.match(
		rule("apps/desktop/src/preload/a.ts", 'import { x } from "../renderer/b.ts";')[0] ?? "",
		/processes share code only through shared/,
	);
});

test("ui features build on the layers below them and never on each other", () => {
	assert.deepEqual(
		rule("packages/ui/src/features/chat/a.tsx", 'import { navigate } from "../../framework/routes.ts";'),
		[],
	);
	assert.deepEqual(rule("packages/ui/src/features/chat/a.tsx", 'import { x } from "./layout.ts";'), []);
	assert.match(
		rule("packages/ui/src/features/chat/a.tsx", 'import { x } from "../routines/b.ts";')[0] ?? "",
		/never imports another feature/,
	);
	assert.match(
		rule("packages/ui/src/features/chat/a.tsx", 'import { x } from "../../shell/Sidebar.tsx";')[0] ?? "",
		/may not import shell/,
	);
	assert.match(
		rule("packages/ui/src/framework/a.ts", 'import { x } from "../client/store.ts";')[0] ?? "",
		/nothing of the app/,
	);
	assert.deepEqual(rule("packages/ui/src/shell/a.tsx", 'import { x } from "../features/chat/ChatView.tsx";'), []);
	assert.match(rule("packages/ui/src/stuff/a.ts", 'import { x } from "../framework/a.ts";')[0] ?? "", /is not a layer/);
});

test("core folders import each other in no cycle, of any length", () => {
	const two = findViolations({
		"packages/core/src/bots/a.ts": 'import { x } from "../vault/b.ts";',
		"packages/core/src/vault/b.ts": 'import { y } from "../bots/a.ts";',
		"packages/core/src/runs/c.ts": 'import { z } from "../bots/a.ts";',
	});
	assert.deepEqual(two.map(key).sort(), [
		"packages/core/src/bots | packages/core/src/vault | core folders form a cycle",
		"packages/core/src/vault | packages/core/src/bots | core folders form a cycle",
	]);
	const three = findViolations({
		"packages/core/src/a/x.ts": 'import { b } from "../b/y.ts";',
		"packages/core/src/b/y.ts": 'import { c } from "../c/z.ts";',
		"packages/core/src/c/z.ts": 'import { a } from "../a/x.ts";',
	});
	assert.equal(three.length, 3);
	assert.match(three[0].reason, /a\/ imports b\/ .*b\/ -> c\/ -> a\/ leads back/);
});

test("a cycle's key does not depend on which files make it", () => {
	const before = findViolations({
		"packages/core/src/bots/m.ts": 'import { x } from "../vault/b.ts";',
		"packages/core/src/vault/b.ts": 'import { y } from "../bots/m.ts";',
	}).map(key);
	const after = findViolations({
		"packages/core/src/bots/a.ts": 'import { x } from "../vault/b.ts";',
		"packages/core/src/bots/m.ts": 'import { x } from "../vault/b.ts";',
		"packages/core/src/vault/b.ts": 'import { y } from "../bots/m.ts";',
	}).map(key);
	assert.deepEqual(after, before);
});
