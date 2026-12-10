import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

export const BOT_USER = /^bot_[0-9a-f]{16}$/;
export const RUNUSER = "/usr/sbin/runuser";
const SESSIONS = "/var/lib/kb/sessions.json";
const PORTS = "/etc/netguard-ports";

export interface Session {
	user: string;
	uid: number;
	display: number;
	vncPort: number;
	debugPort: number;
}

export async function run(command: string[], options: { input?: string; env?: Record<string, string> } = {}) {
	const child = Bun.spawn(command, {
		stdin: options.input === undefined ? "ignore" : new TextEncoder().encode(options.input),
		stdout: "pipe",
		stderr: "pipe",
		env: { ...process.env, ...options.env },
	});
	const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
	return { code, stdout, stderr };
}

export async function runBytes(command: string[], env: Record<string, string> = {}) {
	const child = Bun.spawn(command, { stdout: "pipe", stderr: "ignore", env: { ...process.env, ...env } });
	const [bytes, code] = await Promise.all([new Response(child.stdout).arrayBuffer(), child.exited]);
	return { code, bytes: new Uint8Array(bytes) };
}

function readSessions(): Record<string, number> {
	try {
		return JSON.parse(readFileSync(SESSIONS, "utf8")) as Record<string, number>;
	} catch {
		return {};
	}
}

const sessions = new Map<string, Session>();
const starting = new Map<string, Promise<Session>>();

async function ensureUser(user: string): Promise<number> {
	if (!BOT_USER.test(user)) throw new Error("not a bot user");
	if ((await run(["id", "-u", user])).code !== 0) {
		const added = await run(["useradd", "--create-home", "--shell", "/bin/bash", "--groups", "botshare", user]);
		if (added.code !== 0 && !added.stderr.includes("already exists")) throw new Error(`useradd failed: ${added.stderr}`);
	}
	await run(["chmod", "700", `/home/${user}`]);
	return Number((await run(["id", "-u", user])).stdout.trim());
}

function allocate(user: string): number {
	const all = readSessions();
	if (all[user] === undefined) {
		all[user] = Math.max(0, ...Object.values(all)) + 1;
		mkdirSync("/var/lib/kb", { recursive: true });
		writeFileSync(SESSIONS, JSON.stringify(all));
	}
	return all[user]!;
}

function registerPorts(session: Session): void {
	const lines = existsSync(PORTS) ? readFileSync(PORTS, "utf8").split("\n").filter(Boolean) : [];
	const wanted = [`${session.vncPort} ${session.uid}`, `${session.debugPort} ${session.uid}`];
	const kept = lines.filter((line) => !wanted.some((entry) => entry.split(" ")[0] === line.split(" ")[0]));
	writeFileSync(PORTS, [...kept, ...wanted].join("\n") + "\n");
}

export function ensureSession(user: string): Promise<Session> {
	const existing = sessions.get(user);
	if (existing && existsSync(`/tmp/.X11-unix/X${existing.display}`)) return Promise.resolve(existing);
	const pending = starting.get(user);
	if (pending) return pending;
	const start = (async () => {
		const uid = await ensureUser(user);
		const n = allocate(user);
		const session: Session = { user, uid, display: 10 + n, vncPort: 5900 + n, debugPort: 9222 + n };
		registerPorts(session);
		if (!existsSync(`/tmp/.X11-unix/X${session.display}`)) {
			Bun.spawn([RUNUSER, "-u", user, "--", "/opt/computer/desktop/session.sh", String(session.display), String(session.vncPort)], {
				stdio: ["ignore", "ignore", "ignore"],
				env: {
					HOME: `/home/${user}`,
					USER: user,
					XAUTHORITY: `/home/${user}/.Xauthority`,
					PATH: process.env.PATH ?? "/usr/bin:/bin",
					...(process.env.TZ ? { TZ: process.env.TZ } : {}),
					...(process.env.KB_LANGUAGE ? { LANGUAGE: process.env.KB_LANGUAGE.replace("-", "_") } : {}),
				},
			});
			for (let i = 0; i < 100 && !existsSync(`/tmp/.X11-unix/X${session.display}`); i++) await Bun.sleep(100);
		}
		for (let attempt = 0; ; attempt++) {
			try {
				const probe = await Bun.connect({ hostname: "127.0.0.1", port: session.vncPort, socket: { data() {} } });
				probe.end();
				break;
			} catch {
				if (attempt >= 99) throw new Error("the VNC display did not start");
				await Bun.sleep(100);
			}
		}
		sessions.set(user, session);
		return session;
	})();
	starting.set(user, start);
	return start.finally(() => starting.delete(user));
}

export function knownSessions(): Session[] {
	return [...sessions.values()];
}

export type DesktopRequest =
	| { action: "screenshot" }
	| { action: "click" | "double_click" | "move"; x: number; y: number }
	| { action: "type"; text: string }
	| { action: "key"; keys: string[] }
	| { action: "scroll"; x: number; y: number; dy: number }
	| { action: "drag"; points: Array<{ x: number; y: number }> };

const DRAG_STEPS = 8;

export async function desktopAction(user: string, request: DesktopRequest) {
	const session = await ensureSession(user);
	const env = { DISPLAY: `:${session.display}`, XAUTHORITY: `/home/${user}/.Xauthority` };
	const as = (command: string[]) => [RUNUSER, "-u", user, "--", ...command];
	const xdotool = (...args: string[]) => run(as(["xdotool", ...args]), { env });
	switch (request.action) {
		case "screenshot": {
			const shot = await runBytes(as(["import", "-window", "root", "png:-"]), env);
			if (shot.code !== 0) return { error: "The screenshot failed." };
			return { image: { data: Buffer.from(shot.bytes).toString("base64"), mimeType: "image/png" } };
		}
		case "click":
		case "double_click":
		case "move":
			await xdotool("mousemove", String(Math.round(request.x)), String(Math.round(request.y)));
			if (request.action !== "move") await xdotool("click", "--repeat", request.action === "double_click" ? "2" : "1", "1");
			return {};
		case "type":
			await xdotool("type", "--delay", "15", "--", request.text);
			return {};
		case "key":
			await xdotool("key", "--", ...request.keys);
			return {};
		case "scroll":
			await xdotool("mousemove", String(Math.round(request.x)), String(Math.round(request.y)));
			await xdotool("click", "--repeat", String(Math.min(20, Math.abs(Math.round(request.dy)))), request.dy < 0 ? "4" : "5");
			return {};
		case "drag": {
			const [first, ...rest] = request.points;
			if (!first || rest.length === 0) return { error: "A drag needs at least two points." };
			const move = (x: number, y: number) => xdotool("mousemove", String(Math.round(x)), String(Math.round(y)));
			await move(first.x, first.y);
			const under = /WINDOW=(\d+)/.exec((await xdotool("getmouselocation", "--shell")).stdout)?.[1];
			if (under) await xdotool("windowactivate", "--sync", under);
			await Bun.sleep(500);
			await xdotool("mousedown", "1");
			await Bun.sleep(100);
			try {
				let from = first;
				for (const point of rest) {
					for (let step = 1; step <= DRAG_STEPS; step++) {
						await move(from.x + ((point.x - from.x) * step) / DRAG_STEPS, from.y + ((point.y - from.y) * step) / DRAG_STEPS);
						await Bun.sleep(15);
					}
					from = point;
				}
			} finally {
				await xdotool("mouseup", "1");
			}
			return {};
		}
	}
}
