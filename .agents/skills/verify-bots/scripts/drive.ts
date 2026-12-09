// Drives the Bots web app the way a user does, one command per call, against one app and browser it started itself.
// Usage, from the repository root: node .agents/skills/verify-bots/scripts/drive.ts <command> [options]
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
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

// A recording is a background process (`recorder`) that screenshots the page into ffmpeg, 25 frames a second,
// until `record stop` leaves `recordStop` for it.
const recordingPath = join(runDir, "recording.json");
const recordReady = join(runDir, "recording.ready");
const recordStop = join(runDir, "recording.stop");
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** While recording, a pause around each action, so a viewer sees what was clicked before the screen changes. */
const paced = async (action: () => Promise<unknown>) => {
	const recording = existsSync(recordingPath);
	if (recording) await sleep(600);
	await action();
	if (recording) await sleep(900);
};

/** The ffmpeg that `playwright install` puts beside the browsers. */
function ffmpeg(): string {
	const cache =
		process.env.PLAYWRIGHT_BROWSERS_PATH ||
		(process.platform === "win32"
			? join(process.env.LOCALAPPDATA ?? homedir(), "ms-playwright")
			: process.platform === "darwin"
				? join(homedir(), "Library", "Caches", "ms-playwright")
				: join(homedir(), ".cache", "ms-playwright"));
	const binary = { win32: "ffmpeg-win64.exe", darwin: "ffmpeg-mac" }[process.platform as string] ?? "ffmpeg-linux";
	const found = (existsSync(cache) ? readdirSync(cache) : [])
		.filter((dir) => dir.startsWith("ffmpeg-"))
		.sort()
		.reverse()
		.map((dir) => join(cache, dir, binary))
		.find((path) => existsSync(path));
	return found ?? fail("No ffmpeg to record with. In apps/web run: bunx playwright install ffmpeg");
}

async function stopRecording(): Promise<string | undefined> {
	if (!existsSync(recordingPath)) return undefined;
	const { pid, file } = JSON.parse(readFileSync(recordingPath, "utf8")) as { pid: number; file: string };
	writeFileSync(recordStop, "");
	const until = Date.now() + 60_000;
	while (alive(pid) && Date.now() < until) await sleep(200);
	if (alive(pid)) killTree(pid);
	rmSync(recordingPath, { force: true });
	rmSync(recordStop, { force: true });
	return file;
}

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
			if (await answers(`http://127.0.0.1:${cdpPort}/json/version`))
				fail(`A browser already answers on CDP port ${cdpPort}. Pick another --cdp-port, or stop the stray browser.`);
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
			// Chrome's appearance set to Light, as Playwright shows pages while a command runs. Otherwise the page follows
			// the machine between commands, and a recording, which watches between commands, turns dark on a dark machine.
			mkdirSync(join(profile, "Default"), { recursive: true });
			writeFileSync(
				join(profile, "Default", "Preferences"),
				JSON.stringify({ browser: { theme: { color_scheme: 1, color_scheme2: 1 } } }),
			);
			const browserLog = openSync(join(runDir, "browser.log"), "w");
			const browser = spawn(
				chromium.executablePath(),
				[
					`--remote-debugging-port=${cdpPort}`,
					`--user-data-dir=${profile}`,
					"--headless=new",
					"--no-first-run",
					"--window-size=1440,900",
					// Ubuntu 23.10 and later refuse Chrome's sandbox to unprivileged users, as on CI runners. Playwright
					// turns it off for the same reason; this browser only ever opens the app the driver started.
					...(process.platform === "linux" ? ["--no-sandbox"] : []),
					"about:blank",
				],
				{ detached: true, stdio: ["ignore", browserLog, browserLog], windowsHide: true },
			);
			browser.unref();
			const browserPid = browser.pid ?? fail("Could not start the browser; run: bunx playwright install chromium");
			writeFileSync(
				statePath,
				JSON.stringify({ appPid, appUrl, browserPid, cdpPort, profile, backend } satisfies Session, null, "\t"),
			);
			await waitFor(`the app at ${appUrl} (log: .verify/app.log)`, () => answers(appUrl), 90_000);
			await waitFor(
				"the browser (log: .verify/browser.log)",
				() => answers(`http://127.0.0.1:${cdpPort}/json/version`),
				30_000,
			);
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
		case "click": {
			const element = target(await page());
			await paced(() => element.click());
			break;
		}
		case "fill": {
			const element = target(await page());
			const value = flags.get("value") ?? fail("--value is required.");
			// Typed key by key while recording, so the video shows the text arriving.
			await paced(() =>
				existsSync(recordingPath)
					? element.fill("").then(() => element.pressSequentially(value, { delay: 40 }))
					: element.fill(value),
			);
			break;
		}
		case "press": {
			const p = await page();
			const key = positional[0] ?? fail("Name the key, such as Enter.");
			await paced(() => p.keyboard.press(key));
			break;
		}
		case "record": {
			if (positional[0] === "stop") {
				const file = await stopRecording();
				console.log(file ? `Recorded ${file}` : "Nothing is recording.");
				break;
			}
			if (positional[0] !== "start") fail("record start <file.webm> | record stop");
			readSession();
			if (existsSync(recordingPath)) fail("Already recording. Run `drive.ts record stop` first.");
			const file = evidence(positional[1] ?? fail("Name the file, such as .verify/evidence/chat/send.webm."));
			if (!file.endsWith(".webm")) fail("Record to a .webm file.");
			ffmpeg();
			rmSync(recordReady, { force: true });
			rmSync(recordStop, { force: true });
			const log = openSync(join(runDir, "recorder.log"), "w");
			const recorder = spawn(process.execPath, [import.meta.filename, "recorder", file], {
				detached: true,
				stdio: ["ignore", log, log],
				windowsHide: true,
			});
			recorder.unref();
			const pid = recorder.pid ?? fail("Could not start the recorder.");
			writeFileSync(recordingPath, JSON.stringify({ pid, file }));
			await waitFor("the recorder (log: .verify/recorder.log)", async () => existsSync(recordReady), 20_000);
			console.log(`Recording to ${file}. Drive the journey, then: drive.ts record stop`);
			break;
		}
		// The background half of `record start`; not for direct use.
		case "recorder": {
			const file = positional[0] ?? fail("recorder needs a file.");
			const p = await page();
			const { width, height } = await p.evaluate(() => ({ width: innerWidth, height: innerHeight }));
			const [w, h] = [width - (width % 2), height - (height % 2)];
			const encoder = spawn(
				ffmpeg(),
				// VP9 in WebM: every ffmpeg build Playwright ships has it, and GitHub and browsers play it.
				["-loglevel", "error", "-f", "image2pipe", "-framerate", "25", "-c:v", "mjpeg", "-i", "pipe:0", "-y", "-an"]
					.concat(["-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "8", "-row-mt", "1", "-crf", "32"])
					.concat([
						"-b:v",
						"2M",
						"-pix_fmt",
						"yuv420p",
						"-vf",
						`scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:0:0:gray`,
					])
					.concat([file]),
				{ stdio: ["pipe", "inherit", "inherit"], windowsHide: true },
			);
			// Screenshots, not Chrome's screencast: the screencast draws the app's translucent surfaces over black.
			const cdp = await p.context().newCDPSession(p);
			let frame: Buffer | undefined;
			let done = false;
			const until = Date.now() + 15 * 60_000;
			const stopped = () => done || existsSync(recordStop) || Date.now() > until;
			const capture = (async () => {
				while (!stopped()) {
					const shot = await cdp
						.send("Page.captureScreenshot", { format: "jpeg", quality: 85, optimizeForSpeed: true })
						.catch(() => undefined);
					if (shot) frame = Buffer.from(shot.data, "base64");
					else await sleep(100);
				}
			})();
			while (!frame && !stopped()) await sleep(20);
			writeFileSync(recordReady, "");
			// A screenshot takes longer than a frame; the clock repeats the latest one in between.
			while (!stopped()) {
				if (frame) encoder.stdin.write(frame);
				await sleep(40);
			}
			done = true;
			await capture;
			encoder.stdin.end();
			await new Promise((done) => encoder.on("close", done));
			break;
		}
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
			const recorded = await stopRecording();
			if (recorded) console.log(`Recorded ${recorded}`);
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
  record start <file.webm> | record stop            a video of what you drive in between
  stop                                              stop what start started; evidence is kept`);
	}
}

await main();
process.exit(0);
