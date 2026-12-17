import { randomUUID } from "node:crypto";
import pg from "pg";
import { describe, expect, it } from "vitest";
import { createTestDatabase, testServerUrl } from "../src/testing/postgres.ts";

describe.skipIf(!testServerUrl)("test database", () => {
	it("rejects prepare without a variant and invalid or overlong variants", async () => {
		await expect(createTestDatabase({ prepare: async () => undefined })).rejects.toThrow(/requires a variant/);
		await expect(createTestDatabase({ variant: "bad-name" })).rejects.toThrow(/Invalid test database variant/);
		await expect(createTestDatabase({ variant: "a".repeat(37) })).rejects.toThrow(/Invalid test database variant/);
	});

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

	it("builds a missing template once when two callers race and clones it cleanly for both", async () => {
		const variant = `race_${randomUUID().replaceAll("-", "").slice(0, 8)}`;
		let prepared = 0;
		const prepare = async (ownerUrl: string) => {
			prepared += 1;
			const owner = new pg.Client({ connectionString: ownerUrl });
			await owner.connect();
			try {
				await owner.query("CREATE TABLE template_marker (id int PRIMARY KEY)");
				await owner.query("INSERT INTO template_marker (id) VALUES (42)");
				await owner.query("GRANT SELECT ON TABLE template_marker TO bots_app");
			} finally {
				await owner.end();
			}
		};
		const settled = await Promise.allSettled([
			createTestDatabase({ variant, prepare }),
			createTestDatabase({ variant, prepare }),
		]);
		const created = settled
			.filter(
				(result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof createTestDatabase>>> =>
					result.status === "fulfilled",
			)
			.map((result) => result.value);
		try {
			const failed = settled.find((result): result is PromiseRejectedResult => result.status === "rejected");
			if (failed) throw failed.reason;
			expect(prepared).toBe(1);
			expect(created[0]!.ownerUrl).not.toBe(created[1]!.ownerUrl);
			for (const database of created) {
				const runtime = new pg.Client({ connectionString: database.runtimeUrl });
				await runtime.connect();
				try {
					const { rows } = await runtime.query<{ id: number }>("SELECT id FROM template_marker");
					expect(rows).toEqual([{ id: 42 }]);
				} finally {
					await runtime.end();
				}
			}
		} finally {
			await Promise.allSettled(created.map((database) => database.drop()));
			const admin = new pg.Client({ connectionString: testServerUrl });
			await admin.connect();
			try {
				const templates = await admin.query<{ q: string }>(
					"SELECT quote_ident(datname) AS q FROM pg_database WHERE starts_with(datname, $1)",
					[`bots_test_tpl_${variant}_`],
				);
				for (const { q } of templates.rows) {
					await admin.query(`DROP DATABASE IF EXISTS ${q} WITH (FORCE)`);
				}
			} finally {
				await admin.end();
			}
		}
	}, 120_000);
});
