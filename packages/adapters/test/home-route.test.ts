import { writeDoc } from "@bots/core/account";
import { scopedDatabase } from "@bots/db";
import { createTestDatabase, type TestDatabase, testServerUrl } from "@bots/db/testing";
import type { HomeRouting } from "@bots/protocol";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { homeFetch, type LocalModelsConfig } from "../src/desktop/local-models.ts";

const ACCOUNT = "acct-home-route";

describe.skipIf(!testServerUrl)("the cloud's home route", () => {
	let database: TestDatabase;
	let pool: pg.Pool;
	let config: LocalModelsConfig;

	beforeAll(async () => {
		database = await createTestDatabase();
		const owner = new pg.Client({ connectionString: database.ownerUrl });
		await owner.connect();
		await owner.query("INSERT INTO accounts (id, workspace_id, email, created_at) VALUES ($1, $1, $2, 0)", [
			ACCOUNT,
			"home@example.com",
		]);
		await owner.end();
		pool = new pg.Pool({ connectionString: database.runtimeUrl, max: 4 });
		config = { pool, database: scopedDatabase(pool), kek: undefined as never, models: undefined as never };
	}, 120_000);

	afterAll(async () => {
		await pool?.end();
		await database?.drop();
	});

	const route = (routing: Partial<HomeRouting>) =>
		config.database.account(ACCOUNT, (sql) =>
			writeDoc(sql, ACCOUNT, "home-routing", {
				enabled: true,
				route: "desktop",
				failClosed: true,
				allowedPrivateHosts: [],
				...routing,
			}),
		);

	it("goes direct when home routing is off, and stops traffic instead of falling back when the desktop is offline and fail-closed is on", async () => {
		await route({ enabled: false });
		expect(await homeFetch(config, ACCOUNT, "http://example.com/")).toBeUndefined();
		await route({ failClosed: true });
		expect(await homeFetch(config, ACCOUNT, "http://example.com/")).toEqual({
			ok: false,
			error: "Home routing is on and the desktop app is offline, so traffic is stopped.",
		});
		await route({ failClosed: false });
		expect(await homeFetch(config, ACCOUNT, "http://example.com/")).toBeUndefined();
	});
});
