import { spawn } from "node:child_process";
import { createServer, type Server } from "node:http";
import { fileURLToPath } from "node:url";
import type { AddressInfo } from "node:net";
import { guardedFetch } from "@heygofer/core/web";
import { afterAll, beforeAll, expect, it } from "vitest";
import { addressCheckedLookup, publicOnlyFetch } from "../src/network/public-fetch.ts";

let server: Server;
let port = 0;
let hits = 0;

beforeAll(async () => {
	server = createServer((request, response) => {
		if (request.url === "/redirect") return response.writeHead(307, { location: `http://127.0.0.1:${port}/` }).end();
		hits++;
		response.end("reached");
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	port = (server.address() as AddressInfo).port;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

it("refuses a name that resolves to a public address when checked and to a private one when connecting", async () => {
	hits = 0;
	const transport = publicOnlyFetch([], async () => [{ address: "127.0.0.1", family: 4 }]);
	await expect(
		guardedFetch(
			`http://rebind.example:${port}/`,
			{},
			{ allowPrivate: [], resolve: async () => ["93.184.216.34"], fetch: transport },
		),
	).rejects.toThrow();
	expect(hits).toBe(0);
	const open = await guardedFetch(
		`http://rebind.example:${port}/`,
		{},
		{
			allowPrivate: [],
			resolve: async () => ["93.184.216.34"],
			fetch: publicOnlyFetch(["rebind.example"], async () => [{ address: "127.0.0.1", family: 4 }]),
		},
	);
	expect(await open.text()).toBe("reached");
	expect(hits).toBe(1);
});

it("refuses a private address under Bun too", async () => {
	hits = 0;
	const source = new URL("../src/network/public-fetch.ts", import.meta.url).href;
	const script = `const { publicOnlyFetch } = await import(${JSON.stringify(source)});
try { await publicOnlyFetch()(new URL("http://127.0.0.1:${port}/"), {}); console.log("fetched"); }
catch (error) { console.log(error.message); }`;
	const child = spawn("bun", ["--eval", script], { cwd: fileURLToPath(new URL("..", import.meta.url)) });
	let output = "";
	child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
	child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
	const code = await new Promise((resolve) => child.on("close", resolve));
	expect(output.trim()).toBe("Bun's fetch ignores the address check; run connectors and site access under Node");
	expect(code).toBe(0);
	expect(hits).toBe(0);
}, 30_000);

it("refuses a private address written as an IP, and one a redirect leads to", async () => {
	hits = 0;
	await expect(publicOnlyFetch()(new URL(`http://127.0.0.1:${port}/`), {})).rejects.toThrow();
	const named = publicOnlyFetch(["rebind.example"], async () => [{ address: "127.0.0.1", family: 4 }]);
	await expect(named(new URL(`http://rebind.example:${port}/redirect`), {})).rejects.toThrow();
	expect(hits).toBe(0);
});

it("reaches an allowed private host, and names the refused address", async () => {
	const transport = publicOnlyFetch([`127.0.0.1:${port}`]);
	expect(await (await transport(new URL(`http://127.0.0.1:${port}/`), {})).text()).toBe("reached");
	const answers = await new Promise<{ error: Error | null }>((resolve) =>
		addressCheckedLookup(async () => [{ address: "10.0.0.5", family: 4 }], [])(
			"internal.example",
			{ all: true },
			(error) => resolve({ error }),
		),
	);
	expect(answers.error?.message).toMatch(/internal\.example \(10\.0\.0\.5\) is a private address/);
	const mixed = await new Promise<{ error: Error | null }>((resolve) =>
		addressCheckedLookup(
			async () => [
				{ address: "93.184.216.34", family: 4 },
				{ address: "169.254.169.254", family: 4 },
			],
			[],
		)("mixed.example", {}, (error) => resolve({ error })),
	);
	expect(mixed.error?.message).toMatch(/169\.254\.169\.254/);
});
