import { BrowserWindow } from "electron";
import { serverAddress } from "./server.ts";

const SUBMIT = "https://choose-server.invalid/";
const REACH_MS = 8_000;

const escape = (text: string) =>
	text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function page(value: string, hosted: string, problem?: string): string {
	return `<!doctype html><html><head><meta charset="utf-8"><title>Change server</title><style>
body{font:14px system-ui,sans-serif;margin:24px;color:#1c1c1c;background:#fafafa}
@media (prefers-color-scheme:dark){body{color:#eee;background:#1e1e1e}input{background:#2a2a2a;color:#eee}}
h1{font-size:16px;margin:0 0 8px}p{margin:0 0 14px;color:#777}
input{width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #bbb;border-radius:8px;font:inherit}
.problem{color:#c62828;margin:8px 0 0}.row{display:flex;gap:8px;margin-top:16px;justify-content:flex-end}
button{padding:7px 14px;border-radius:8px;border:1px solid #bbb;background:transparent;color:inherit;font:inherit}
button.primary{background:#1d6fe0;border-color:#1d6fe0;color:#fff}
</style></head><body><form action="${SUBMIT}" method="get">
<h1>Change server</h1><p>The address you open HeyGofer at in the browser. The app restarts and you sign in there.</p>
<input name="origin" aria-label="Server address" value="${escape(value)}" placeholder="https://bots.example.com" autofocus>
${problem ? `<p class="problem" role="alert">${escape(problem)}</p>` : ""}
<div class="row"><button name="use" value="hosted" type="submit">Use ${escape(new URL(hosted).host)}</button>
<button class="primary" type="submit">Connect</button></div></form></body></html>`;
}

async function reachable(origin: string): Promise<boolean> {
	try {
		const response = await fetch(`${origin}/healthz`, { signal: AbortSignal.timeout(REACH_MS) });
		return response.ok;
	} catch {
		return false;
	}
}

export function askForServer(
	parent: BrowserWindow | undefined,
	current: string,
	hosted: string,
): Promise<string | undefined> {
	const dialog = new BrowserWindow({
		width: 440,
		height: 270,
		useContentSize: true,
		resizable: false,
		minimizable: false,
		maximizable: false,
		...(parent ? { parent, modal: true } : {}),
		title: "Change server",
		autoHideMenuBar: true,
		webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false },
	});
	const show = (value: string, problem?: string) =>
		void dialog.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(page(value, hosted, problem))}`);
	return new Promise((resolve) => {
		let chosen: string | undefined;
		dialog.webContents.on("will-navigate", (event, url) => {
			if (!url.startsWith(SUBMIT)) return;
			event.preventDefault();
			const query = new URL(url).searchParams;
			const typed = query.get("origin") ?? "";
			if (query.get("use") === "hosted") {
				chosen = hosted;
				dialog.close();
				return;
			}
			const origin = serverAddress(typed);
			if (typeof origin !== "string") return show(typed, origin.problem);
			void reachable(origin).then((ok) => {
				if (!ok) return show(typed, `No HeyGofer server answered at ${origin}.`);
				chosen = origin;
				dialog.close();
			});
		});
		dialog.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
		dialog.on("closed", () => resolve(chosen));
		show(current === hosted ? "" : current);
	});
}
