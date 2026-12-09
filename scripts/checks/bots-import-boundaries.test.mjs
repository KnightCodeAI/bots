import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { builtinModules } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ALLOWLIST_FILE = "scripts/checks/bots-import-boundaries.allowlist.json";
const SOURCE = /\.(?:[cm]?[jt]sx?)$/;
const MAX_FILES_PER_FOLDER = 40;
const MAX_LINES_PER_FILE = 1000;

const PACKAGES = {
	"@bots/protocol": "packages/protocol",
	"@bots/core": "packages/core",
	"@bots/ports": "packages/ports",
	"@bots/adapters": "packages/adapters",
	"@bots/db": "packages/db",
	"@bots/ui": "packages/ui",
	"@bots/api": "apps/api",
	"@bots/worker": "apps/worker",
};

const ENGINE_LIBRARIES = [
	"@knightcode/durable",
	"@knightcode/chord",
	"@knightcode/ai",
	"@knightcode/mcp",
	"@knightcode/env",
];
const RUNTIME_SPECIFIC_ENTRY = /\/(?:node|bun|cloudflare)(?:\/|$)/;

const SCOPE = [
	"packages/protocol/src",
	"packages/core/src",
	"packages/ports/src",
	"packages/adapters/src",
	"packages/db/src",
	"apps/api/src",
	"apps/worker/src",
	"infra/src",
];

const isTestCode = (file) =>
	/(?:^|\/)test\//.test(file) || /\.(?:test|spec)\.[^/]+$/.test(file) || /\/testing\//.test(file);
const isGenerated = (file) => file.startsWith("packages/db/src/generated/");
const packageOf = (file) =>
	Object.values(PACKAGES).find((dir) => file.startsWith(`${dir}/`)) ??
	(file.startsWith("infra/") ? "infra" : undefined);
const scopedName = (specifier) =>
	specifier.startsWith("@") ? specifier.split("/").slice(0, 2).join("/") : specifier.split("/")[0];
const isBuiltin = (specifier) => specifier.startsWith("node:") || builtinModules.includes(scopedName(specifier));
const isWorkspace = (specifier) => specifier.startsWith("@knightcode/") || specifier.startsWith("@bots/");
const isVendor = (specifier) => !specifier.startsWith(".") && !isBuiltin(specifier) && !isWorkspace(specifier);

const MAY_IMPORT = {
	"packages/protocol": { "@knightcode/schema": true, "@knightcode/chord": true },
	"packages/core": {
		"@bots/protocol": true,
		"@bots/ports": false,
		"@knightcode/schema": true,
		...Object.fromEntries(ENGINE_LIBRARIES.map((name) => [name, true])),
	},
	"packages/ports": { "@bots/protocol": true },
	"packages/db": { "@bots/protocol": true, "@bots/ports": false, "@knightcode/durable": true },
};
const ANYTHING = new Set(["packages/adapters", "apps/api", "apps/worker", "infra"]);
const VENDOR_ALLOWED_OUTSIDE_PROVIDERS = {
	"packages/protocol": ["typebox"],
	"packages/db": ["pg", "@prisma/adapter-pg", "@prisma/client"],
	"apps/api": ["hono", "@hono/node-server", "ws", "pg"],
	"apps/worker": ["hono", "@hono/node-server", "pg"],
	infra: [],
};
const ADAPTERS_SHARED_VENDORS = ["pg", "undici", "@resvg/resvg-wasm"];

const TOKEN = new RegExp(
	[
		String.raw`\/\/[^\n]*`,
		String.raw`\/\*[\s\S]*?\*\/`,
		String.raw`(?<![\w$.])(import|export)\b\s*(type\s+)?(?:(?:[\w$]+|\*(?:\s*as\s+[\w$]+)?|\{[^}]*\})(?:\s*,\s*(?:\*\s*as\s+[\w$]+|\{[^}]*\}))?\s*from\s*)?["']([^"'\n]+)["']`,
		String.raw`(?<![\w$.])(import|require)\s*\(\s*["']([^"'\n]+)["']`,
		String.raw`"(?:\\.|[^"\\\n])*"`,
		String.raw`'(?:\\.|[^'\\\n])*'`,
		String.raw`\x60(?:\\[\s\S]|[^\\\x60])*\x60`,
	].join("|"),
	"g",
);

export function extractImports(source) {
	const imports = [];
	for (const match of source.matchAll(TOKEN)) {
		if (match[3]) {
			const braces = /\{([^}]*)\}/.exec(match[0])?.[1];
			const allTypes =
				braces !== undefined &&
				/^[^,]+$|,/.test(braces) &&
				braces
					.split(",")
					.map((s) => s.trim())
					.filter(Boolean)
					.every((s) => s.startsWith("type "));
			const sideEffectOnly = !/\bfrom\b/.test(match[0]);
			imports.push({
				specifier: match[3],
				type:
					Boolean(match[2]) || (allTypes && !sideEffectOnly && !/^\s*(?:import|export)\s+[\w$]+\s*,/.test(match[0])),
			});
		} else if (match[5]) imports.push({ specifier: match[5], type: false });
	}
	return imports;
}

function violationOf(file, pkg, { specifier, type }) {
	const test = isTestCode(file);
	if (pkg !== "infra" && pkg !== "apps/api" && pkg !== "apps/worker" && /process\.env/.test("")) return undefined;
	if (isWorkspace(specifier)) {
		const name = scopedName(specifier);
		if (name === "@bots/ui" && !test) return "server code never imports the UI package";
		if (ANYTHING.has(pkg)) return undefined;
		const rules = MAY_IMPORT[pkg];
		if (!rules || !(name in rules)) return `${pkg} may not import ${name}`;
		if (rules[name] === false && !type) return `${pkg} may import ${name} only as types (use \`import type\`)`;
		if (
			pkg === "packages/core" &&
			ENGINE_LIBRARIES.includes(name) &&
			RUNTIME_SPECIFIC_ENTRY.test(specifier.slice(name.length))
		)
			return `${pkg} may import ${name} only through its portable entry points, not ${specifier}`;
		if (pkg === "packages/db" && name === "@knightcode/durable" && specifier !== "@knightcode/durable/storage/postgres")
			return `${pkg} may import only @knightcode/durable/storage/postgres from durable, not ${specifier}`;
		return undefined;
	}
	if (!isVendor(specifier) || test) return undefined;
	const vendor = scopedName(specifier);
	if (pkg === "packages/adapters") {
		if (/^packages\/adapters\/src\/providers\/[^/]+\/[^/]+\//.test(file)) return undefined;
		return ADAPTERS_SHARED_VENDORS.includes(vendor)
			? undefined
			: `vendor SDK ${vendor} outside adapters/src/providers/`;
	}
	if (pkg === "packages/core") return `@bots/core imports no vendor package (${vendor})`;
	if (pkg === "packages/ports") return `@bots/ports imports no vendor package (${vendor})`;
	return (VENDOR_ALLOWED_OUTSIDE_PROVIDERS[pkg] ?? []).includes(vendor)
		? undefined
		: `vendor SDK ${vendor} outside adapters/src/providers/`;
}

function crossProviderViolation(file, specifier) {
	const own = /^packages\/adapters\/src\/providers\/([^/]+\/[^/]+)\//.exec(file)?.[1];
	if (!own) return undefined;
	const target =
		/^@bots\/adapters\/providers\/([^/]+\/[^/]+)/.exec(specifier)?.[1] ?? relativeProvider(file, specifier);
	if (!target) return undefined;
	if (own === target) return undefined;
	return `a provider imports no other provider's folder (${target})`;
}

function relativeProvider(file, specifier) {
	if (!specifier.startsWith(".")) return undefined;
	const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier));
	return /^packages\/adapters\/src\/providers\/([^/]+\/[^/]+)/.exec(resolved)?.[1];
}

export function findViolations(sources) {
	const found = [];
	for (const [file, text] of Object.entries(sources)) {
		const pkg = packageOf(file);
		if (!pkg || isGenerated(file)) continue;
		for (const imported of extractImports(text)) {
			const reason = violationOf(file, pkg, imported) ?? crossProviderViolation(file, imported.specifier);
			if (reason) found.push({ file, specifier: imported.specifier, reason });
		}
		const readsEnv = /\bprocess\.env\b/.test(stripCommentsAndStrings(text));
		if (readsEnv && !isTestCode(file) && !/\/(?:composition|main|migrate)\.ts$/.test(file))
			found.push({
				file,
				specifier: "process.env",
				reason: "only composition.ts (and an app's main) reads process.env",
			});
		if (!isTestCode(file) && text.split("\n").length > MAX_LINES_PER_FILE)
			found.push({ file, specifier: "", reason: `over ${MAX_LINES_PER_FILE} lines` });
	}
	const perFolder = {};
	for (const file of Object.keys(sources))
		if (packageOf(file) && !isTestCode(file) && !isGenerated(file))
			perFolder[path.posix.dirname(file)] = (perFolder[path.posix.dirname(file)] ?? 0) + 1;
	for (const [folder, count] of Object.entries(perFolder))
		if (count > MAX_FILES_PER_FOLDER)
			found.push({ file: folder, specifier: "", reason: `over ${MAX_FILES_PER_FOLDER} code files in one folder` });
	return found;
}

function stripCommentsAndStrings(text) {
	return text.replace(TOKEN, (match) => (match.startsWith("/") || /^["'\x60]/.test(match) ? "" : match));
}

function trackedSources() {
	const listed = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "--", ...SCOPE], {
		cwd: root,
		encoding: "utf8",
	});
	const files = listed.split("\n").filter((file) => SOURCE.test(file));
	return Object.fromEntries(files.map((file) => [file, readFileSync(path.join(root, file), "utf8")]));
}

const key = ({ file, specifier, reason }) => `${file} | ${specifier} | ${reason}`;

test("the Bots server packages keep their layering", () => {
	const allowlist = JSON.parse(readFileSync(path.join(root, ALLOWLIST_FILE), "utf8"));
	const allowed = new Set(allowlist.entries.map((entry) => entry.key));
	const fresh = findViolations(trackedSources()).filter((violation) => !allowed.has(key(violation)));
	assert.deepEqual(
		fresh.map(key),
		[],
		`New layering violations. Fix them, or (old code only) add each to ${ALLOWLIST_FILE} with a reason.`,
	);
});

test("every allowlist entry still names a real violation", () => {
	const allowlist = JSON.parse(readFileSync(path.join(root, ALLOWLIST_FILE), "utf8"));
	const current = new Set(findViolations(trackedSources()).map(key));
	const stale = allowlist.entries.filter((entry) => !current.has(entry.key)).map((entry) => entry.key);
	assert.deepEqual(stale, [], "Remove these allowlist entries: the violations are gone.");
	for (const entry of allowlist.entries)
		assert.ok(entry.reason?.trim(), `allowlist entry without a reason: ${entry.key}`);
});

const rule = (file, text) => findViolations({ [file]: text }).map((violation) => violation.reason);

test("@bots/core may import the engine libraries at runtime, through portable entry points only", () => {
	assert.deepEqual(rule("packages/core/src/runs/a.ts", 'import { defineTool } from "@knightcode/durable";'), []);
	assert.deepEqual(rule("packages/core/src/runs/a.ts", 'import { diffRevisions } from "@knightcode/chord/delta";'), []);
	assert.deepEqual(rule("packages/core/src/runs/a.ts", 'import { McpClient } from "@knightcode/mcp";'), []);
	assert.match(
		rule(
			"packages/core/src/runs/a.ts",
			'import { openNodeSqliteStorage } from "@knightcode/durable/storage/sqlite/node";',
		)[0] ?? "",
		/portable entry points/,
	);
	assert.match(
		rule("packages/core/src/runs/a.ts", 'import { x } from "@knightcode/chord/sqlite/cloudflare";')[0] ?? "",
		/portable entry points/,
	);
	assert.match(
		rule("packages/core/src/runs/a.ts", 'import { registerBunOAuthFlows } from "@knightcode/ai/bun";')[0] ?? "",
		/portable entry points/,
	);
});

test("@bots/core imports @bots/ports as types only, and nothing server-side", () => {
	assert.deepEqual(rule("packages/core/src/a.ts", 'import type { JobName } from "@bots/ports";'), []);
	assert.deepEqual(rule("packages/core/src/a.ts", 'import { type JobName } from "@bots/ports";'), []);
	assert.match(rule("packages/core/src/a.ts", 'import { JOB_NAMES } from "@bots/ports";')[0] ?? "", /only as types/);
	assert.match(rule("packages/core/src/a.ts", 'import { openDatabase } from "@bots/db";')[0] ?? "", /may not import/);
	assert.match(
		rule("packages/core/src/a.ts", 'import { S3Client } from "@aws-sdk/client-s3";')[0] ?? "",
		/no vendor package/,
	);
});

test("@bots/db imports durable's Postgres storage and nothing else of it", () => {
	assert.deepEqual(
		rule("packages/db/src/a.ts", 'import { PostgresStorage } from "@knightcode/durable/storage/postgres";'),
		[],
	);
	assert.match(
		rule("packages/db/src/a.ts", 'import { Harness } from "@knightcode/durable";')[0] ?? "",
		/only @knightcode\/durable\/storage\/postgres/,
	);
});

test("vendor SDKs stay in their own provider folder", () => {
	assert.deepEqual(
		rule(
			"packages/adapters/src/providers/object-storage/s3/index.ts",
			'import { S3Client } from "@aws-sdk/client-s3";',
		),
		[],
	);
	assert.match(
		rule("packages/adapters/src/files/a.ts", 'import { S3Client } from "@aws-sdk/client-s3";')[0] ?? "",
		/outside adapters/,
	);
	assert.match(
		rule("apps/api/src/a.ts", 'import { S3Client } from "@aws-sdk/client-s3";')[0] ?? "",
		/outside adapters/,
	);
	assert.match(
		rule("packages/adapters/src/providers/email/smtp/index.ts", 'import { x } from "../cloudflare/index.ts";')[0] ?? "",
		/other provider/,
	);
	assert.match(
		rule(
			"packages/adapters/src/providers/email/smtp/index.ts",
			'import { x } from "@bots/adapters/providers/email/resend";',
		)[0] ?? "",
		/other provider/,
	);
});

test("only composition roots read process.env; comments and strings do not count", () => {
	assert.match(rule("packages/db/src/a.ts", "const url = process.env.DATABASE_URL;")[0] ?? "", /process\.env/);
	assert.deepEqual(
		rule("packages/db/src/a.ts", '// process.env is read in composition.ts\nconst s = "process.env";'),
		[],
	);
	assert.deepEqual(rule("apps/api/src/composition.ts", "const url = process.env.DATABASE_URL;"), []);
});

test("server code never imports the UI package, and type-only imports are told apart", () => {
	assert.match(rule("apps/api/src/a.ts", 'import { App } from "@bots/ui";')[0] ?? "", /UI package/);
	assert.deepEqual(
		extractImports(
			'import type { A } from "a"; import { type B, type C } from "b"; import { D, type E } from "c"; export * from "d";',
		).map((i) => i.type),
		[true, true, false, false],
	);
});
