import pg from "pg";
import { describe, expect, it } from "vitest";
import { createTestDatabase, testServerUrl } from "../src/testing/postgres.ts";

describe.skipIf(!testServerUrl)("test database", () => {
	it("lets a connection that is closing finish before it drops the database", async () => {
		const database = await createTestDatabase();
		const client = new pg.Client({ connectionString: database.ownerUrl });
		await client.connect();
		const errors: string[] = [];
		client.on("error", (error: Error & { code?: string }) => errors.push(error.code ?? error.message));
		const dropped = database.drop();
		await new Promise((resolve) => setTimeout(resolve, 300));
		await client.end();
		await dropped;
		expect(errors).toEqual([]);
	}, 60_000);

	it("still drops a database whose connection never closes", async () => {
		const database = await createTestDatabase();
		const client = new pg.Client({ connectionString: database.ownerUrl });
		await client.connect();
		const killed = new Promise<string | undefined>((resolve) =>
			client.on("error", (error: Error & { code?: string }) => resolve(error.code)),
		);
		await database.drop();
		expect(await killed).toBe("57P01");
	}, 60_000);
});
