import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { HOSTED_ORIGIN, saveServer, serverAddress, serverOrigin } from "../src/main/server.ts";

it("reads what people type as a server's origin", () => {
	expect(serverAddress("bots.example.com")).toBe("https://bots.example.com");
	expect(serverAddress(" https://bots.example.com/settings/account ")).toBe("https://bots.example.com");
	expect(serverAddress("http://localhost:8080")).toBe("http://localhost:8080");
	expect(serverAddress("http://127.0.0.1:8080/")).toBe("http://127.0.0.1:8080");
	expect(serverAddress("http://bots.example.com")).toEqual({ problem: expect.stringContaining("https://") });
	expect(serverAddress("")).toEqual({ problem: expect.stringContaining("address") });
	expect(serverAddress("https://")).toEqual({ problem: "That is not a web address." });
});

it("uses the saved server, unless HEYGOFER_ORIGIN pins one", () => {
	const dir = mkdtempSync(join(tmpdir(), "heygofer-server-"));
	expect(serverOrigin({}, dir)).toBe(HOSTED_ORIGIN);
	saveServer(dir, "https://bots.example.com");
	expect(readFileSync(join(dir, "server"), "utf8")).toBe("https://bots.example.com");
	expect(serverOrigin({}, dir)).toBe("https://bots.example.com");
	expect(serverOrigin({ HEYGOFER_ORIGIN: "http://localhost:8080" }, dir)).toBe("http://localhost:8080");
	saveServer(dir, HOSTED_ORIGIN);
	expect(existsSync(join(dir, "server"))).toBe(false);
	expect(serverOrigin({}, dir)).toBe(HOSTED_ORIGIN);
	writeFileSync(join(dir, "server"), "http://evil.example.com");
	expect(serverOrigin({}, dir)).toBe(HOSTED_ORIGIN);
});
