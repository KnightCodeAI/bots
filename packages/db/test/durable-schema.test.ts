import { readFileSync } from "node:fs";
import { POSTGRES_SCHEMA_VERSIONS } from "@knightcode/durable/storage/postgres";
import { expect, it } from "vitest";

const normalize = (sql: string) => sql.replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").trim();

it("copies durable's Postgres schema verbatim", () => {
	const migration = normalize(
		readFileSync(new URL("../prisma/migrations/0002_runtime/migration.sql", import.meta.url), "utf8"),
	);
	expect(POSTGRES_SCHEMA_VERSIONS.map((version) => version.version)).toEqual([1]);
	for (const statement of POSTGRES_SCHEMA_VERSIONS[0]!.statements)
		expect(migration).toContain(`${normalize(statement)};`);
});
