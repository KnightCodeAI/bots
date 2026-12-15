import { scopedDatabase } from "@heygofer/db";
import { createTestDatabase, type TestDatabase, testServerUrl } from "@heygofer/db/testing";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { computerProviders } from "../src/bots/computer-providers.ts";

describe.skipIf(!testServerUrl)("shared fake computer", () => {
	let database: TestDatabase;
	const pools: pg.Pool[] = [];
	const stateDir = mkdtempSync(join(tmpdir(), "bots-fake-computer-"));

	beforeAll(async () => {
		database = await createTestDatabase();
	}, 120_000);

	afterAll(async () => {
		await Promise.all(pools.map((pool) => pool.end()));
		await database?.drop();
		rmSync(stateDir, { recursive: true, force: true });
	});

	const startProcess = () => {
		const pool = new pg.Pool({ connectionString: database.runtimeUrl, max: 4 });
		pools.push(pool);
		return computerProviders(
			{ provider: "fake", e2b: { template: "t" }, fakeStateDir: stateDir },
			scopedDatabase(pool),
		);
	};

	it("keeps both processes' writes when they call the same computer at once", async () => {
		const computer = "acct_one:main";
		const api = startProcess()(computer);
		const worker = startProcess()(computer);
		await api.provision("box");
		await Promise.all(Array.from({ length: 10 }, (_, i) => (i % 2 ? api : worker).snapshot("box", i + 1)));
		const saved = JSON.parse(readFileSync(join(stateDir, `${encodeURIComponent(computer)}.json`), "utf8")) as {
			snapshots: { generation: number }[];
		};
		expect(saved.snapshots.map((snapshot) => snapshot.generation).sort((a, b) => a - b)).toEqual([
			1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
		]);
		const exported: Uint8Array[] = [];
		for await (const part of worker.exportWorkspace("box")) exported.push(part);
		expect(exported).toHaveLength(1);
	}, 60_000);
});
