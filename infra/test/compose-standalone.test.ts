import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (name: string) => readFileSync(new URL(`../compose/${name}`, import.meta.url), "utf8");
const passed = (text: string) => new Set([...text.matchAll(/(?<!\$)\$\{([A-Z0-9_]+)/g)].map((match) => match[1]!));
const STANDALONE_ONLY = ["BOTS_API_BIND", "DATABASE_URL", "DATABASE_MIGRATION_URL"];

it("the server-panel compose file passes every setting the installer's compose file does", () => {
	const main = passed(read("docker-compose.yml"));
	const standalone = passed(read("docker-compose.standalone.yml"));
	expect([...main].filter((key) => !standalone.has(key) && key !== "BOTS_WORKER_HEALTH_PORT")).toEqual([]);
	expect([...standalone].filter((key) => !main.has(key) && !STANDALONE_ONLY.includes(key))).toEqual([]);
});

it("the server-panel compose file requires nothing and builds nothing", () => {
	const text = read("docker-compose.standalone.yml");
	expect(text).not.toMatch(/:\?/);
	expect(text).not.toMatch(/^\s+build:/m);
});
