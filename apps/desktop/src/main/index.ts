// The Bots desktop app's main process: one sandboxed window on the Bots UI, served from app://desktop (the origin the
// API answers with CORS), the session in the OS keychain, sign-in through the system browser and back on a
// knightcode-bots://signin link, and "Let bots use this computer" with native questions.
import { existsSync, statSync } from "node:fs";
import { join, normalize, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import {
	app,
	BrowserWindow,
	clipboard,
	dialog,
	ipcMain,
	Menu,
	type MenuItemConstructorOptions,
	net,
	protocol,
	safeStorage,
	shell,
} from "electron";
import { HOST_CHANNEL } from "../shared/host-protocol.ts";
import { BOTS_ORIGIN, DesktopBots, isBotsSignInLink } from "./desktop-bots.ts";
import { handleHost } from "./host.ts";

/** The renderer's origin; the API answers its calls with CORS (DESKTOP_ORIGIN on the server). */
const ORIGIN = "app://desktop";
const LINK_SCHEME = "knightcode-bots";
/** The built renderer (vite), next to this bundle. */
const RENDERER_DIR = resolve(__dirname, "renderer");
/** Development: a Vite dev server instead of the built renderer (fake backend only; its origin gets no CORS). */
const DEV_URL = process.env.BOTS_DESKTOP_DEV_URL;
const SOCKETS = BOTS_ORIGIN.replace(/^http/, "ws");
const CSP = [
	"default-src 'self'",
	"script-src 'self'",
	"style-src 'self' 'unsafe-inline'",
	`img-src 'self' data: blob: ${BOTS_ORIGIN}`,
	"font-src 'self' data:",
	`connect-src 'self' ${BOTS_ORIGIN} ${SOCKETS}`,
	`frame-src ${BOTS_ORIGIN} https://sandbox-${new URL(BOTS_ORIGIN).host}`,
	"worker-src 'self' blob:",
].join("; ");

protocol.registerSchemesAsPrivileged([
	{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

// Another profile (tests, a second account): its own session, settings and single-instance lock.
if (process.env.BOTS_DESKTOP_USER_DATA) app.setPath("userData", resolve(process.env.BOTS_DESKTOP_USER_DATA));

// One app at a time: a second launch (or the sign-in link opening one) hands its link to the first.
if (!app.requestSingleInstanceLock()) app.quit();

// The browser's sign-in link opens this app. In development the app runs as `electron <dir>`, so the link names both.
if (process.defaultApp && process.argv[1]) {
	app.setAsDefaultProtocolClient(LINK_SCHEME, process.execPath, [resolve(process.argv[1])]);
} else {
	app.setAsDefaultProtocolClient(LINK_SCHEME);
}

let window: BrowserWindow | undefined;

const bots = new DesktopBots({
	dir: app.getPath("userData"),
	keychain: safeStorage,
	openExternal: (url) => shell.openExternal(url),
	// A device code the user types into the provider's page.
	showCode: (code) => {
		clipboard.writeText(code);
		void dialog.showMessageBox({ message: `Enter this code in your browser: ${code}`, detail: "It is on your clipboard." });
	},
});

/** "Let bots use this computer": native questions, commands in the user's own shell from their home folder. */
const computerLink = bots.computerLink({
	home: app.getPath("home"),
	confirm: async (message) =>
		(
			await dialog.showMessageBox({
				type: "warning",
				buttons: ["Let bots use this computer", "Cancel"],
				defaultId: 1,
				cancelId: 1,
				message: "Let bots use this computer?",
				detail: message,
			})
		).response === 0,
	ask: async ({ botId, command }) => {
		const { response } = await dialog.showMessageBox({
			type: "question",
			buttons: ["Allow", "Allow on this computer", "Deny"],
			defaultId: 2,
			cancelId: 2,
			message: "A bot wants to run a command on this computer",
			detail: `${botId}:\n\n${command}`,
		});
		return response === 0 ? "allow" : response === 1 ? "allow-on-this-computer" : "deny";
	},
});

function openLink(url: string): void {
	if (isBotsSignInLink(url)) void bots.complete(url);
	if (window) {
		if (window.isMinimized()) window.restore();
		window.focus();
	}
}

app.on("second-instance", (_event, argv) => {
	const link = argv.find((arg) => arg.startsWith(`${LINK_SCHEME}://`));
	if (link) openLink(link);
	else window?.focus();
});
// macOS hands links to the running app.
app.on("open-url", (event, url) => {
	event.preventDefault();
	openLink(url);
});

/** Serves the built renderer at app://desktop; an unknown path gets index.html (the UI routes by path). */
async function serveRenderer(request: Request): Promise<Response> {
	const url = new URL(request.url);
	if (url.host !== "desktop") return new Response(null, { status: 404 });
	const relative = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, "");
	let file = join(RENDERER_DIR, relative);
	// Never outside the renderer folder.
	if (file !== RENDERER_DIR && !file.startsWith(RENDERER_DIR + sep)) return new Response(null, { status: 403 });
	if (!existsSync(file) || statSync(file).isDirectory()) file = join(RENDERER_DIR, "index.html");
	const response = await net.fetch(pathToFileURL(file).toString());
	const headers = new Headers(response.headers);
	if (file.endsWith(".html")) headers.set("content-security-policy", CSP);
	return new Response(response.body, { status: response.status, headers });
}

/** The renderer's frame, and only it, may call the host. */
function fromRenderer(frameUrl: string | undefined): boolean {
	if (!frameUrl) return false;
	const url = new URL(frameUrl);
	// A URL's `origin` is "null" for a custom scheme such as app://, so the scheme and host are compared.
	if (`${url.protocol}//${url.host}` === ORIGIN) return true;
	return DEV_URL !== undefined && url.origin === new URL(DEV_URL).origin;
}

function createWindow(): void {
	window = new BrowserWindow({
		width: 1280,
		height: 840,
		minWidth: 900,
		minHeight: 600,
		title: "KnightCode Bots",
		show: false,
		backgroundColor: "#121212",
		webPreferences: {
			preload: join(__dirname, "preload.cjs"),
			contextIsolation: true,
			sandbox: true,
			nodeIntegration: false,
			webSecurity: true,
		},
	});
	window.once("ready-to-show", () => window?.show());
	window.on("closed", () => {
		window = undefined;
	});
	const contents = window.webContents;
	// The window stays on the app; links to the web open in the browser.
	contents.setWindowOpenHandler(({ url }) => {
		if (/^https?:\/\//.test(url)) void shell.openExternal(url);
		return { action: "deny" };
	});
	contents.on("will-navigate", (event, url) => {
		if (fromRenderer(url)) return;
		event.preventDefault();
		if (/^https?:\/\//.test(url)) void shell.openExternal(url);
	});
	void window.loadURL(DEV_URL ?? `${ORIGIN}/`);
}

function buildMenu(): void {
	const template: MenuItemConstructorOptions[] = [
		...(process.platform === "darwin" ? [{ role: "appMenu" as const }] : []),
		{ role: "fileMenu" },
		{ role: "editMenu" },
		{
			label: "View",
			submenu: [
				{ role: "reload" },
				{ role: "toggleDevTools" },
				{ type: "separator" },
				{ role: "resetZoom" },
				{ role: "zoomIn" },
				{ role: "zoomOut" },
				{ type: "separator" },
				{ role: "togglefullscreen" },
			],
		},
		{
			label: "Account",
			submenu: [
				{
					label: "Sign out",
					click: () => {
						bots.signOut();
						window?.webContents.reload();
					},
				},
			],
		},
		{ role: "windowMenu" },
	];
	Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.handle(HOST_CHANNEL, (event, method: unknown, params: unknown) => {
	if (!fromRenderer(event.senderFrame?.url)) throw new Error("Not from the app's window");
	return handleHost(method, params, { bots, computerLink });
});

app.whenReady().then(() => {
	protocol.handle("app", serveRenderer);
	buildMenu();
	createWindow();
	// Bots reach this computer again only if the user had turned that on.
	void computerLink.start().catch((error: unknown) => console.error("bots computer link", error));
	// Windows and Linux pass the link that launched the app as an argument.
	const link = process.argv.find((arg) => arg.startsWith(`${LINK_SCHEME}://`));
	if (link) openLink(link);
});

app.on("activate", () => {
	if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

app.on("window-all-closed", () => {
	if (process.platform !== "darwin") app.quit();
});
