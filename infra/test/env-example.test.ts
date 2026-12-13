import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (name: string) => readFileSync(new URL(`../compose/${name}`, import.meta.url), "utf8");
const composed = (text: string) => new Set([...text.matchAll(/(?<!\$)\$\{([A-Z0-9_]+)/g)].map((match) => match[1]!));
const listed = (text: string) => new Set([...text.matchAll(/^([A-Z0-9_]+)=/gm)].map((match) => match[1]!));

it("every setting in .env.example reaches a container, and every setting compose passes is in .env.example", () => {
	const example = listed(read(".env.example"));
	const compose = composed(read("docker-compose.yml"));
	const dev = composed(read("docker-compose.dev.yml"));
	expect([...example].filter((key) => !compose.has(key) && !dev.has(key))).toEqual([]);
	expect([...compose, ...dev].filter((key) => !example.has(key))).toEqual([]);
});
