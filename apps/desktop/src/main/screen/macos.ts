import { execFile } from "node:child_process";
import type { Element, Modifier, ScreenDriver } from "./screen.ts";

const SCRIPT = `ObjC.import("Cocoa");
ObjC.import("CoreGraphics");
function namesOf(app, owner) {
	const names = owner ? [owner] : [];
	if (app && !app.isNil()) {
		if (!app.localizedName.isNil()) names.push(app.localizedName.js);
		if (!app.executableURL.isNil()) names.push(app.executableURL.lastPathComponent.js);
	}
	return names;
}
function post(event) { $.CGEventPost(0, event); }
function mouse(type, x, y, button, clicks) {
	const event = $.CGEventCreateMouseEvent(null, type, { x: x, y: y }, button);
	if (clicks) $.CGEventSetIntegerValueField(event, 1, clicks);
	post(event);
}
function run(argv) {
	const a = JSON.parse(argv[1] || "{}");
	switch (argv[0]) {
		case "front":
			return JSON.stringify(namesOf($.NSWorkspace.sharedWorkspace.frontmostApplication));
		case "at": {
			const windows = ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(1 | 16, 0))) || [];
			for (const w of windows) {
				const b = w.kCGWindowBounds;
				if (!b || w.kCGWindowAlpha === 0) continue;
				if (a.x >= b.X && a.x < b.X + b.Width && a.y >= b.Y && a.y < b.Y + b.Height)
					return JSON.stringify(namesOf($.NSRunningApplication.runningApplicationWithProcessIdentifier(w.kCGWindowOwnerPID), w.kCGWindowOwnerName));
			}
			return "[]";
		}
		case "click": {
			const [down, up, button] = a.right ? [3, 4, 1] : [1, 2, 0];
			mouse(5, a.x, a.y, 0, 0);
			for (let n = 1; n <= a.times; n++) { mouse(down, a.x, a.y, button, n); mouse(up, a.x, a.y, button, n); }
			return "{}";
		}
		case "scroll": {
			mouse(5, a.x, a.y, 0, 0);
			post($.CGEventCreateScrollWheelEvent2(null, 1, 1, a.amount, 0, 0));
			return "{}";
		}
		case "type":
			Application("System Events").keystroke(a.text);
			return "{}";
		case "key": {
			const events = Application("System Events");
			const using = { using: a.modifiers };
			if (a.code !== undefined) events.keyCode(a.code, using);
			else events.keystroke(a.key, using);
			return "{}";
		}
		case "tree": {
			const events = Application("System Events");
			const front = events.processes.whose({ frontmost: true })[0];
			const queue = [front.windows[0]];
			const found = [];
			const until = Date.now() + 3000;
			while (queue.length && found.length < 400 && Date.now() < until) {
				const element = queue.shift();
				try {
					const p = element.properties();
					const name = p.name || p.description || p.title || "";
					if (name && p.position && p.size) found.push([p.role || "", String(name), p.position[0], p.position[1], p.size[0], p.size[1]]);
					for (const child of element.uiElements()) queue.push(child);
				} catch (error) {}
			}
			return JSON.stringify(found);
		}
	}
	throw new Error("unknown step " + argv[0]);
}`;

const KEY_CODES: Record<string, number> = {
	enter: 36,
	tab: 48,
	escape: 53,
	backspace: 51,
	delete: 117,
	up: 126,
	down: 125,
	left: 123,
	right: 124,
	home: 115,
	end: 119,
	pageup: 116,
	pagedown: 121,
	space: 49,
	f1: 122,
	f2: 120,
	f3: 99,
	f4: 118,
	f5: 96,
	f6: 97,
	f7: 98,
	f8: 100,
	f9: 101,
	f10: 109,
	f11: 103,
	f12: 111,
};
const HELD: Record<Modifier, string> = {
	ctrl: "control down",
	shift: "shift down",
	alt: "option down",
	cmd: "command down",
};

export function macosDriver(scale: number): ScreenDriver {
	const call = (step: string, args: Record<string, unknown> = {}) =>
		new Promise<unknown>((resolve, reject) =>
			execFile(
				"osascript",
				["-l", "JavaScript", "-e", SCRIPT, step, JSON.stringify(args)],
				{ timeout: 20_000, maxBuffer: 4 * 1024 * 1024 },
				(error, stdout, stderr) =>
					error ? reject(new Error(`${stderr || error.message}`.trim())) : resolve(JSON.parse(stdout || "null")),
			),
		);
	const points = (x: number, y: number) => ({ x: x / scale, y: y / scale });
	return {
		front: async () => (await call("front")) as string[],
		at: async (x, y) => (await call("at", points(x, y))) as string[],
		click: async (x, y, right, double) => void (await call("click", { ...points(x, y), right, times: double ? 2 : 1 })),
		type: async (text) => void (await call("type", { text })),
		key: async (key, modifiers) =>
			void (await call("key", {
				...(KEY_CODES[key] !== undefined ? { code: KEY_CODES[key] } : { key }),
				modifiers: modifiers.map((modifier) => HELD[modifier]),
			})),
		scroll: async (x, y, amount) => void (await call("scroll", { ...points(x, y), amount })),
		tree: async () =>
			((await call("tree")) as [string, string, number, number, number, number][]).map(
				([role, name, x, y, w, h]): Element => ({
					role,
					name,
					x: x * scale,
					y: y * scale,
					w: w * scale,
					h: h * scale,
				}),
			),
		close: () => {},
	};
}
