import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const source = join(root, "docs", "help");
const target = join(root, "packages", "core", "src", "help", "help-docs.ts");

function helpDocsSource(dir: string): string {
	const topics = readdirSync(dir)
		.filter((name) => name.endsWith(".md"))
		.map((name) => name.slice(0, -3))
		.sort();
	const entries = topics.map((topic) => {
		const text = readFileSync(join(dir, `${topic}.md`), "utf8").replace(/\r\n/g, "\n");
		const literal = text.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
		return `\t${/^[a-z]+$/.test(topic) ? topic : JSON.stringify(topic)}: \`${literal}\`,\n`;
	});
	return `import type { HelpDocs } from "./help-tool.ts";\n\nexport const HELP_DOCS: HelpDocs = {\n${entries.join("")}};\n`;
}

const want = helpDocsSource(source);
const have = readFileSync(target, "utf8").replace(/\r\n/g, "\n");
if (process.argv.includes("--check")) {
	if (want !== have) {
		console.error("packages/core/src/help/help-docs.ts differs from docs/help. Run: bun run sync:help");
		process.exit(1);
	}
} else if (want !== have) {
	writeFileSync(target, want);
	console.log("Wrote packages/core/src/help/help-docs.ts from docs/help.");
}
