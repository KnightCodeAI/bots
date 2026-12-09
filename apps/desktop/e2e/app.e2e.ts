// The built desktop app (dist/), launched in Electron: the Bots UI on the in-memory backend, the browser sign-in when
// signed out, and the renderer's sandbox (no Node, only the host methods).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { _electron as electron, type ElectronApplication, expect, test } from "@playwright/test";

// No trailing separator: on Windows `...\"` would escape the closing quote of the argument.
const appDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const profiles: string[] = [];
let running: ElectronApplication | undefined;

async function launch(env: Record<string, string>): Promise<ElectronApplication> {
	const profile = mkdtempSync(join(tmpdir(), "bots-desktop-"));
	profiles.push(profile);
	running = await electron.launch({ args: [appDir], env: { ...process.env, BOTS_DESKTOP_USER_DATA: profile, ...env } });
	return running;
}

test.afterEach(async () => {
	await running?.close();
	running = undefined;
	for (const profile of profiles.splice(0)) rmSync(profile, { recursive: true, force: true });
});

test("shows the Bots app from app://desktop on the in-memory backend", async () => {
	const app = await launch({ KNIGHTCODE_BOTS_FAKE: "1" });
	const page = await app.firstWindow();
	await expect(page).toHaveTitle("KnightCode Bots");
	expect(page.url().startsWith("app://desktop/")).toBe(true);
	// No screenshot: the window opens hidden and shows on ready-to-show, which under xvfb in CI can come late or not
	// at all, so a capture failed now and then while every assertion here held.
	await expect(page.getByText("Reviewer", { exact: true }).first()).toBeVisible({ timeout: 20_000 });
});

test("offers the browser sign-in when signed out, and its sandbox reaches only the host methods", async () => {
	// A server nothing listens on: signed out, nothing is fetched.
	const app = await launch({ KNIGHTCODE_BOTS_ORIGIN: "http://127.0.0.1:9" });
	const page = await app.firstWindow();
	await expect(page.getByRole("heading", { name: "Sign in to KnightCode Bots" })).toBeVisible({ timeout: 20_000 });
	await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
	const sandbox = await page.evaluate(async () => {
		const host = (window as unknown as { botsHost: { call(method: string, params: object): Promise<unknown> } }).botsHost;
		const refused = await host.call("bots/notAMethod", {}).then(
			() => "answered",
			(error: Error) => error.message,
		);
		const status = await host.call("bots/status", {});
		const scope = await host.call("bots/ticket", { scope: "everything" }).then(
			() => "answered",
			(error: Error) => error.message,
		);
		return { node: typeof (window as unknown as { require?: unknown }).require, refused, status, scope };
	});
	expect(sandbox.node).toBe("undefined");
	expect(sandbox.refused).toContain("Unknown host method");
	expect(sandbox.status).toEqual({ signedIn: false, origin: "http://127.0.0.1:9" });
	expect(sandbox.scope).toContain("Unknown ticket scope");
});
