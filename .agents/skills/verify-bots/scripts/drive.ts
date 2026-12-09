// Drives the Bots web app the way a user does, one command per call, against one app and browser it started itself.
// Usage, from the repository root: node .agents/skills/verify-bots/scripts/drive.ts <command> [options]
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { chromium, type Locator, type Page } from "playwright-core";

const root = resolve(import.meta.dirname, "..", "..", "..", "..");
const runDir = join(root, ".verify");
const statePath = join(runDir, "session.json");

type Session = {
	appPid: number;
	appUrl: string;
	browserPid: number;
	cdpPort: number;
	profile: string;
	backend: string;
};

const [command = "help", ...rest] = process.argv.slice(2);
const flags = new Map<string, string>();
const positional: string[] = [];
for (let i = 0; i < rest.length; i++) {
	if (rest[i].startsWith("--"))
		flags.set(rest[i].slice(2), rest[i + 1]?.startsWith("--") || rest[i + 1] === undefined ? "true" : rest[++i]);
	else positional.push(rest[i]);
}

const fail = (message: string): never => {
	console.error(message);
	process.exit(1);
};
const readSession = (): Session =>
	existsSync(statePath)
		? (JSON.parse(readFileSync(statePath, "utf8")) as Session)
		: fail("No session. Run `drive.ts start` first.");
const alive = (pid: number) => {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
};
const killTree = (pid: number) => {
	if (!alive(pid)) return;
	if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
	else {
		try {
			process.kill(-pid, "SIGTERM");
		} catch {
			process.kill(pid, "SIGTERM");
		}
	}
};
const answers = async (url: string) => {
	try {
		return (await fetch(url)).ok;
	} catch {
		return false;
	}
};
const waitFor = async (what: string, check: () => Promise<boolean>, ms: number) => {
	const until = Date.now() + ms;
	while (Date.now() < until) {
		if (await check()) return;
		await new Promise((r) => setTimeout(r, 250));
	}
	fail(`Timed out waiting for ${what}.`);
};

async function page(): Promise<Page> {
	const session = readSession();
	const browser = await chromium.connectOverCDP(`http://127.0.0.1:${session.cdpPort}`);
	const context = browser.contexts()[0] ?? fail("The browser has no context. Run `drive.ts stop` then `start`.");
	return context.pages()[0] ?? (await context.newPage());
}

function target(p: Page): Locator {
	const role = flags.get("role");
	const name = flags.get("name");
	const text = flags.get("text");
	const label = flags.get("label");
	const locator = role
		? p.getByRole(role as Parameters<Page["getByRole"]>[0], name ? { name, exact: flags.has("exact") } : {})
		: label
			? p.getByLabel(label)
			: text
				? p.getByText(text)
				: fail("Name the element: --role <role> [--name <name>] [--exact], --label <label>, or --text <text>.");
	return locator.nth(Number(flags.get("nth") ?? 0));
}

const rendered = (p: Page) => p.locator("#root [role]").first().waitFor({ timeout: 30_000 });
const appPath = (path = "") => `/${path.replace(/^\/+/, "")}`;

const evidence = (file: string) => {
	const path = resolve(root, file);
	mkdirSync(dirname(path), { recursive: true });
	return path;
};

async function main() {
	switch (command) {
		case "start": {
			if (existsSync(statePath)) fail("A session is already running. Run `drive.ts stop` first.");
			const backend = flags.get("backend") ?? "fake";
			if (backend !== "fake") fail("Only --backend fake is supported; see the skill for the real backend.");
			const port = Number(flags.get("port") ?? 5191);
			const cdpPort = Number(flags.get("cdp-port") ?? 9333);
			const appUrl = `http://localhost:${port}`;
			if (await answers(appUrl))
				fail(`Something already answers on ${appUrl}. Pick another --port; never drive an app you did not start.`);
			mkdirSync(runDir, { recursive: true });
			const log = openSync(join(runDir, "app.log"), "w");
			const app = spawn(
				process.platform === "win32" ? "bunx.exe" : "bunx",
				["vite", "--port", String(port), "--strictPort"],
				{
					cwd: join(root, "apps", "web"),
					env: { ...process.env, VITE_FAKE: "1" },
					detached: true,
					stdio: ["ignore", log, log],
					windowsHide: true,
				},
			);
			app.unref();
			const appPid = app.pid ?? fail("Could not start the app; is vite installed (bun install)?");
			const profile = join(tmpdir(), `bots-verify-${Date.now()}`);
			const browser = spawn(
				chromium.executablePath(),
				[
					`--remote-debugging-port=${cdpPort}`,
					`--user-data-dir=${profile}`,
					"--headless=new",
					"--no-first-run",
					"--window-size=1440,900",
					"about:blank",
				],
				{ detached: true, stdio: "ignore", windowsHide: true },
			);
			browser.unref();
			const browserPid = browser.pid ?? fail("Could not start the browser; run: bunx playwright install chromium");
			writeFileSync(
				statePath,
				JSON.stringify({ appPid, appUrl, browserPid, cdpPort, profile, backend } satisfies Session, null, "\t"),
			);
			await waitFor(`the app at ${appUrl} (log: .verify/app.log)`, () => answers(appUrl), 90_000);
			await waitFor("the browser", () => answers(`http://127.0.0.1:${cdpPort}/json/version`), 30_000);
			const p = await page();
			await p.goto(`${appUrl}${appPath(flags.get("path"))}`);
			await rendered(p);
			console.log(`Ready: ${appUrl} on the fake backend, browser on CDP port ${cdpPort}.`);
			break;
		}
		case "doctor": {
			const session = readSession();
			const checks = {
				app: alive(session.appPid) && (await answers(session.appUrl)),
				browser: alive(session.browserPid) && (await answers(`http://127.0.0.1:${session.cdpPort}/json/version`)),
			};
			const url = checks.browser ? (await page()).url() : "unknown";
			console.log(
				JSON.stringify({ ...checks, backend: session.backend, appUrl: session.appUrl, pageUrl: url }, null, "\t"),
			);
			if (!checks.app || !checks.browser) process.exit(1);
			break;
		}
		case "goto": {
			const session = readSession();
			const p = await page();
			await p.goto(`${session.appUrl}${appPath(positional[0])}`);
			await rendered(p);
			console.log(p.url());
			break;
		}
		case "click":
			await target(await page()).click();
			break;
		case "fill":
			await target(await page()).fill(flags.get("value") ?? fail("--value is required."));
			break;
		case "press":
			await (await page()).keyboard.press(positional[0] ?? fail("Name the key, such as Enter."));
			break;
		case "wait":
			await target(await page()).waitFor({
				state: flags.has("gone") ? "hidden" : "visible",
				timeout: Number(flags.get("timeout") ?? 15_000),
			});
			break;
		case "snapshot": {
			const p = await page();
			const text = await p
				.locator(flags.get("within") ?? "body")
				.first()
				.ariaSnapshot();
			if (flags.has("out")) writeFileSync(evidence(flags.get("out")!), `${p.url()}\n${text}\n`);
			console.log(text);
			break;
		}
		case "screenshot": {
			const file = evidence(positional[0] ?? fail("Name the file, such as .verify/evidence/chat.png."));
			await (await page()).screenshot({ path: file, fullPage: flags.has("full") });
			console.log(file);
			break;
		}
		case "stop": {
			if (!existsSync(statePath)) return console.log("No session to stop.");
			const session = readSession();
			killTree(session.browserPid);
			killTree(session.appPid);
			rmSync(session.profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
			rmSync(statePath);
			console.log("Stopped. Evidence under .verify/evidence is kept.");
			break;
		}
		default:
			console.log(`Commands:
  start [--port 5191] [--cdp-port 9333] [--path bots/x]  start the app (fake backend) and a headless browser
  doctor                                            is this session worth driving?
  goto <path>                                       open a path in the app, such as bots/reviewer
  click  --role <role> [--name <name>] [--exact] | --label <label> | --text <text> [--nth N]
  fill   (same target) --value <text>
  press  <key>                                      such as Enter, Escape, Control+K
  wait   (same target) [--gone] [--timeout ms]
  snapshot [--within <css>] [--out <file>]          the accessibility tree, as a user's screen reader sees it
  screenshot <file> [--full]
  stop                                              stop what start started; evidence is kept`);
	}
}

await main();
process.exit(0);
