// A database migration that reached main has run against production: editing or deleting it changes nothing there and
// leaves fresh databases different from production. Migrations are compared by name and content, so a moved folder
// is not a change. A new migration must sort after every migration on main, or databases would apply them out of order.
// The files on disk are compared, staged or not, so an edit is caught before it is committed.
// Usage: node scripts/checks/frozen-migrations.ts [base ref, default the merge base with origin/main]
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const git = (args: string[], input?: string) =>
	execFileSync("git", args, { encoding: "utf8", input, stdio: ["pipe", "pipe", "pipe"] }).trim();
const MIGRATION = /(?:^|\/)prisma\/migrations\/([^/]+\/[^/]+)$/;

function migrations(listing: string): Map<string, string> {
	const found = new Map<string, string>();
	for (const line of listing.split("\n")) {
		const [meta, path] = line.split("\t");
		const name = path && MIGRATION.exec(path)?.[1];
		if (name && name !== "migration_lock.toml") found.set(name, meta.split(" ")[2]);
	}
	return found;
}

/** The migrations in the working tree, tracked or not, each with the blob id its current content would have. */
function onDisk(): Map<string, string> {
	const files = git(["ls-files", "--cached", "--others", "--exclude-standard", "--", "packages"])
		.split("\n")
		.filter((path) => MIGRATION.test(path) && existsSync(path));
	const blobs = files.length > 0 ? git(["hash-object", "--stdin-paths"], files.join("\n")).split("\n") : [];
	return migrations(files.map((path, i) => `100644 blob ${blobs[i]}\t${path}`).join("\n"));
}

const base = process.argv[2] ?? git(["merge-base", "HEAD", "origin/main"]);
const before = migrations(git(["ls-tree", "-r", base, "--", "packages"]));
const now = onDisk();

const problems: string[] = [];
for (const [name, blob] of before) {
	if (!now.has(name)) problems.push(`${name} was deleted`);
	else if (now.get(name) !== blob) problems.push(`${name} was edited`);
}
const newest =
	[...before.keys()]
		.map((name) => name.split("/")[0])
		.sort()
		.at(-1) ?? "";
for (const name of now.keys())
	if (!before.has(name) && name.split("/")[0] <= newest)
		problems.push(`${name} is new but sorts before ${newest}, the newest migration on main`);

if (problems.length > 0) {
	console.error(`Migrations on main are frozen; add a new migration instead.\n${problems.join("\n")}`);
	process.exit(1);
}
console.log(`Migrations unchanged since ${base.slice(0, 10)} (${before.size} files).`);
