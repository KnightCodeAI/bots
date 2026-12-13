import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import type { Element, Modifier, ScreenDriver } from "./screen.ts";

const TREE = `import gi, json, sys, time
gi.require_version("Atspi", "2.0")
from gi.repository import Atspi
active = None
desktop = Atspi.get_desktop(0)
for a in range(desktop.get_child_count()):
    app = desktop.get_child_at_index(a)
    if app is None:
        continue
    for w in range(app.get_child_count()):
        win = app.get_child_at_index(w)
        if win is not None and win.get_state_set().contains(Atspi.StateType.ACTIVE):
            active = win
found, queue, until = [], [active] if active else [], time.time() + 3
while queue and len(found) < 400 and time.time() < until:
    node = queue.pop(0)
    try:
        states = node.get_state_set()
        name = node.get_name() or ""
        if name and states.contains(Atspi.StateType.SHOWING):
            r = node.get_extents(Atspi.CoordType.SCREEN)
            found.append([node.get_role_name(), name, r.x, r.y, r.width, r.height])
        queue.extend(c for c in (node.get_child_at_index(i) for i in range(min(node.get_child_count(), 200))) if c)
    except Exception:
        pass
json.dump(found, sys.stdout)`;

const KEYS: Record<string, string> = {
	enter: "Return",
	tab: "Tab",
	escape: "Escape",
	backspace: "BackSpace",
	delete: "Delete",
	up: "Up",
	down: "Down",
	left: "Left",
	right: "Right",
	home: "Home",
	end: "End",
	pageup: "Prior",
	pagedown: "Next",
	space: "space",
};

export const xdotoolKey = (key: string, modifiers: readonly Modifier[]) =>
	[...modifiers, KEYS[key] ?? (/^f\d+$/.test(key) ? key.toUpperCase() : key)].join("+");

const run = (file: string, args: string[], timeout = 20_000) =>
	new Promise<string>((resolve, reject) =>
		execFile(file, args, { timeout, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
			if (!error) return resolve(stdout);
			reject(
				(error as { code?: unknown }).code === "ENOENT"
					? new Error(`${file} is not installed on the owner's computer; ask them to install it.`)
					: new Error(`${stderr || error.message}`.trim()),
			);
		}),
	);

async function namesOf(window: string): Promise<string[]> {
	if (!/^\d+$/.test(window) || window === "0") return [];
	const names: string[] = [];
	const pid = (await run("xdotool", ["getwindowpid", window]).catch(() => "")).trim();
	if (/^\d+$/.test(pid)) {
		const comm = await readFile(`/proc/${pid}/comm`, "utf8").catch(() => "");
		if (comm.trim()) names.push(comm.trim());
	}
	const wmClass = await run("xprop", ["-id", window, "WM_CLASS"]).catch(() => "");
	for (const [, name] of wmClass.matchAll(/"([^"]*)"/g)) if (name) names.push(name);
	return names;
}

export function linuxDriver(): ScreenDriver {
	return {
		front: async () => namesOf((await run("xdotool", ["getactivewindow"]).catch(() => "")).trim()),
		at: async (x, y) => {
			await run("xdotool", ["mousemove", "--sync", String(x), String(y)]);
			const location = await run("xdotool", ["getmouselocation", "--shell"]);
			return namesOf(/WINDOW=(\d+)/.exec(location)?.[1] ?? "");
		},
		click: async (x, y, right, double) =>
			void (await run("xdotool", [
				"mousemove",
				"--sync",
				String(x),
				String(y),
				"click",
				"--repeat",
				double ? "2" : "1",
				"--delay",
				"80",
				right ? "3" : "1",
			])),
		type: async (text) => void (await run("xdotool", ["type", "--delay", "12", "--", text], 60_000)),
		key: async (key, modifiers) => void (await run("xdotool", ["key", "--", xdotoolKey(key, modifiers)])),
		scroll: async (x, y, amount) =>
			void (await run("xdotool", [
				"mousemove",
				"--sync",
				String(x),
				String(y),
				"click",
				"--repeat",
				String(Math.max(1, Math.abs(amount))),
				"--delay",
				"30",
				amount > 0 ? "4" : "5",
			])),
		tree: async () => {
			const output = await run("python3", ["-c", TREE]).catch(() => "");
			if (!output) return undefined;
			return (JSON.parse(output) as [string, string, number, number, number, number][]).map(
				([role, name, x, y, w, h]): Element => ({ role, name, x, y, w, h }),
			);
		},
		close: () => {},
	};
}
