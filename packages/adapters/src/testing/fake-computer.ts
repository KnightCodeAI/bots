import type { Transport, TransportEvents } from "@knightcode/env";
import {
	type BrowserRequest,
	type BrowserResult,
	chromeProfileDir,
	type ComputerProvider,
	SHARED_DIR,
	type SnapshotHandle,
	type VncChannel,
} from "@heygofer/core/computers";

type FakeFile = { owner: string; mode: number; data: string };

export const STEPS_SITE = "steps.example";
export const CHECKOUT_SITE = "store.example";
const STEPS_ELEMENTS = [
	{ role: "textbox", name: "Search" },
	{ role: "button", name: "Search" },
	{ role: "link", name: "Statements" },
	{ role: "button", name: "Download statement" },
	{ role: "textbox", name: "Password" },
];

export class FakeComputerProvider implements ComputerProvider {
	readonly keepsMemory = false;
	running = false;
	provisioned = false;
	readonly calls: string[] = [];
	readonly files = new Map<string, FakeFile>();
	readonly users = new Set<string>();
	workspace: Uint8Array = new Uint8Array();
	readonly snapshots: SnapshotHandle[] = [];
	readonly stepsActs: { do: string; name: string; text?: string }[] = [];
	readonly checkoutActs: { do: string; ref: string }[] = [];
	readonly #stepsVisits = new Map<string, number>();
	readonly #loadedTitles = new Map<string, string>();
	readonly #recording = new Map<string, number>();
	readonly vncReceived: Uint8Array[] = [];

	saveState(): string {
		return JSON.stringify({
			running: this.running,
			provisioned: this.provisioned,
			files: [...this.files],
			users: [...this.users],
			workspace: new TextDecoder().decode(this.workspace),
			snapshots: this.snapshots,
			snapshotDisks: [...this.#snapshotDisks],
			loadedTitles: [...this.#loadedTitles],
		});
	}
	loadState(saved: string): void {
		const state = JSON.parse(saved) as {
			running: boolean;
			provisioned: boolean;
			files: [string, FakeFile][];
			users: string[];
			workspace: string;
			snapshots: SnapshotHandle[];
			snapshotDisks: [string, string][];
			loadedTitles: [string, string][];
		};
		this.running = state.running;
		this.provisioned = state.provisioned;
		this.files.clear();
		for (const [path, file] of state.files) this.files.set(path, file);
		this.users.clear();
		for (const user of state.users) this.users.add(user);
		this.workspace = new TextEncoder().encode(state.workspace);
		this.snapshots.splice(0, this.snapshots.length, ...state.snapshots);
		this.#snapshotDisks.clear();
		for (const [id, disk] of state.snapshotDisks) this.#snapshotDisks.set(id, disk);
		this.#loadedTitles.clear();
		for (const [key, title] of state.loadedTitles) this.#loadedTitles.set(key, title);
	}

	async provision(id: string) {
		this.calls.push(`provision:${id}`);
		this.provisioned = true;
		this.running = true;
		this.files.clear();
		this.users.clear();
	}
	async reconnect(id: string) {
		this.calls.push(`reconnect:${id}`);
		return this.running;
	}
	async keepAlive(id: string) {
		this.calls.push(`keep-alive:${id}`);
		return this.running;
	}
	async stop(id: string) {
		this.calls.push(`stop:${id}`);
		this.running = false;
		this.files.clear();
		this.users.clear();
	}
	async destroy(id: string) {
		this.calls.push(`destroy:${id}`);
		this.running = false;
		this.provisioned = false;
	}

	addUser(botUser: string) {
		if (this.users.has(botUser)) return;
		this.users.add(botUser);
		this.files.set(`${chromeProfileDir(botUser)}/Default/Cookies`, {
			owner: botUser,
			mode: 0o600,
			data: `cookies of ${botUser}`,
		});
	}

	canRead(user: string, path: string): boolean {
		const file = this.files.get(path);
		if (!file) return false;
		if (path.startsWith(`${SHARED_DIR}/`)) return true;
		const home = /^\/home\/([^/]+)\//.exec(path)?.[1];
		return home === user && file.owner === user;
	}

	async transport(id: string, botUser: string, _token: string, events: TransportEvents): Promise<Transport> {
		if (!this.running) throw new Error("the computer is not running");
		this.calls.push(`transport:${id}:${botUser}`);
		this.addUser(botUser);
		const encoder = new TextEncoder();
		return {
			write: (frame) => {
				const command = JSON.parse(new TextDecoder().decode(frame)) as { read?: string; write?: string; data?: string };
				let reply: unknown;
				if (command.read !== undefined)
					reply = this.canRead(botUser, command.read)
						? { ok: true, data: this.files.get(command.read)!.data }
						: { ok: false, error: "EACCES: permission denied" };
				else if (command.write !== undefined) {
					const home = /^\/home\/([^/]+)\//.exec(command.write)?.[1];
					if (home !== botUser && !command.write.startsWith(`${SHARED_DIR}/`))
						reply = { ok: false, error: "EACCES: permission denied" };
					else {
						this.files.set(command.write, { owner: botUser, mode: 0o644, data: command.data ?? "" });
						reply = { ok: true };
					}
				}
				queueMicrotask(() => events.data(encoder.encode(JSON.stringify(reply))));
			},
			close: () => events.end("closed"),
		};
	}

	async vnc(id: string, botUser: string): Promise<VncChannel> {
		this.calls.push(`vnc:${id}:${botUser}`);
		let toViewer: ((data: Uint8Array) => void) | undefined;
		const early: Uint8Array[] = [];
		const closers = new Set<() => void>();
		let stage = 0;
		const say = (data: Uint8Array) => (toViewer ? toViewer(data) : early.push(data));
		say(new TextEncoder().encode("RFB 003.008\n"));
		return {
			send: (data) => {
				this.vncReceived.push(data);
				if (stage === 0) say(new Uint8Array([1, 1]));
				else if (stage === 1) say(new Uint8Array([0, 0, 0, 0]));
				else if (stage === 2) {
					const name = new TextEncoder().encode("fake");
					const init = new Uint8Array(24 + name.length);
					const view = new DataView(init.buffer);
					view.setUint16(0, 1280);
					view.setUint16(2, 800);
					init.set([32, 24, 0, 1, 0, 255, 0, 255, 0, 255, 16, 8, 0], 4);
					view.setUint32(20, name.length);
					init.set(name, 24);
					say(init);
				}
				stage++;
			},
			close: () => closers.forEach((listener) => listener()),
			onMessage: (listener) => {
				toViewer = listener;
				for (const data of early.splice(0)) listener(data);
			},
			onClose: (listener) => void closers.add(listener),
		};
	}

	#disk(): string {
		return JSON.stringify([...this.files]);
	}
	#restore(disk: string) {
		this.files.clear();
		this.users.clear();
		for (const [path, file] of JSON.parse(disk) as [string, FakeFile][]) {
			this.files.set(path, file);
			const home = /^\/home\/([^/]+)\//.exec(path)?.[1];
			if (home) this.users.add(home);
		}
	}

	async *exportWorkspace(id: string): AsyncIterable<Uint8Array> {
		this.calls.push(`export:${id}`);
		this.workspace = new TextEncoder().encode(this.#disk());
		yield this.workspace;
	}
	async importWorkspace(id: string, data: AsyncIterable<Uint8Array>) {
		this.calls.push(`import:${id}`);
		const parts: Uint8Array[] = [];
		for await (const part of data) parts.push(part);
		const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
		let offset = 0;
		for (const part of parts) {
			all.set(part, offset);
			offset += part.length;
		}
		this.workspace = all;
		if (all.length > 0) this.#restore(new TextDecoder().decode(all));
	}
	async snapshot(id: string, generation: number) {
		this.calls.push(`snapshot:${id}:${generation}`);
		const handle = { id: `snap-${generation}`, generation, createdAt: Date.now() };
		this.snapshots.push(handle);
		this.#snapshotDisks.set(handle.id, this.#disk());
		return handle;
	}
	readonly #snapshotDisks = new Map<string, string>();
	async restoreSnapshot(id: string, handle: SnapshotHandle) {
		this.calls.push(`restore-snapshot:${id}:${handle.generation}`);
		const disk = this.#snapshotDisks.get(handle.id);
		if (disk === undefined) throw new Error("no such snapshot");
		this.#restore(disk);
		this.running = true;
	}
	readonly browserRequests: BrowserRequest[] = [];
	readonly walls = new Map<string, { challenge?: string; blocked?: string }>();
	async #controlAt(id: string, botUser: string): Promise<BrowserResult> {
		const look: BrowserRequest = { action: "snapshot" };
		const { url, title, snapshot } = await FakeComputerProvider.prototype.browser.call(this, id, botUser, look);
		this.browserRequests.splice(this.browserRequests.indexOf(look), 1);
		return { ...(url ? { url } : {}), ...(title ? { title } : {}), ...(snapshot ? { snapshot } : {}) };
	}
	async browser(
		id: string,
		botUser: string,
		request: BrowserRequest,
		page?: { status: number; body: string },
	): Promise<BrowserResult> {
		if (request.action === "snapshot" && request.element !== undefined) return this.#controlAt(id, botUser);
		this.browserRequests.push(request);
		this.addUser(botUser);
		const sessionPath = `${chromeProfileDir(botUser)}/Default/Current Session`;
		const session = JSON.parse(this.files.get(sessionPath)?.data ?? '{"tabs":[],"active":0,"signedIn":[]}') as {
			tabs: string[];
			active: number;
			signedIn: string[];
		};
		const save = () => this.files.set(sessionPath, { owner: botUser, mode: 0o600, data: JSON.stringify(session) });
		const current = () => session.tabs[session.active] ?? "https://shop.example/checkout";
		if (request.action === "navigate") {
			const origin = new URL(request.url).origin;
			const tab = request.newTab ? -1 : session.tabs.findIndex((url) => new URL(url).origin === origin);
			if (tab === -1) session.tabs.push(request.url);
			else session.tabs[tab] = request.url;
			session.active = tab === -1 ? session.tabs.length - 1 : tab;
			save();
		}
		if (request.action === "fill" && /password/i.test(request.ref)) {
			const origin = new URL(current()).origin;
			if (!session.signedIn.includes(origin)) session.signedIn.push(origin);
			save();
		}
		if (request.action === "act" && request.do === "type" && /^(username|password)$/i.test(request.ref)) {
			if (request.ref === "password" && !session.signedIn.includes(new URL(current()).origin))
				session.signedIn.push(new URL(current()).origin);
			save();
			return {
				url: current(),
				title: new URL(current()).host,
				...(request.ref === "password" ? { typedPassword: true } : {}),
			};
		}
		const tabs = () =>
			session.tabs.map((tabUrl, index) => ({
				id: `t${index + 1}`,
				url: tabUrl,
				title: new URL(tabUrl).host,
				active: index === session.active,
			}));
		if (request.action === "tabs") return { tabs: tabs() };
		if (request.action === "signOut") {
			const site = request.site;
			session.signedIn = session.signedIn.filter((origin) => {
				const host = new URL(origin).hostname;
				return host !== site && !host.endsWith(`.${site}`);
			});
			save();
			return { snapshot: `Signed out of ${site}.` };
		}
		if (request.action === "tab") {
			const index = Number(request.id.replace(/^t/, "")) - 1;
			if (!session.tabs[index]) return { error: `No tab ${request.id}. Your tabs:`, tabs: tabs() };
			if (request.close) {
				session.tabs.splice(index, 1);
				session.active = Math.min(session.active, session.tabs.length - 1);
			} else session.active = index;
			save();
			if (request.close) return { tabs: tabs() };
		}
		const url = current();
		const wall = this.walls.get(new URL(url).host);
		if (wall && (request.action === "navigate" || request.action === "snapshot"))
			return { url, title: new URL(url).host, snapshot: "Page text:\nOne moment.", ...wall };
		if (request.action === "point")
			return request.x > 0.5
				? { url, title: new URL(url).host, error: "That spot is not on the page in the bot's browser." }
				: {
						url,
						title: new URL(url).host,
						element: { ref: "7", role: "button", name: "Checkout", selector: "#checkout", text: "Checkout" },
					};
		if (request.action === "record") {
			const since = this.#recording.get(botUser);
			if (!request.stop) {
				if (since === undefined) this.#recording.set(botUser, Date.now());
				return {
					url,
					title: new URL(url).host,
					recording: {
						active: true,
						startedAt: since ?? this.#recording.get(botUser)!,
						...(since !== undefined ? { note: "it was already recording" } : {}),
					},
				};
			}
			if (since === undefined) return { recording: { active: false, note: "Not recording." } };
			this.#recording.delete(botUser);
			const path = `/home/${botUser}/Videos/tab-${since}.mp4`;
			const data = `fake video of ${url}`;
			this.files.set(path, { owner: botUser, mode: 0o644, data });
			return {
				recording: {
					active: false,
					path,
					seconds: Math.max(1, Math.round((Date.now() - since) / 1000)),
					bytes: data.length,
					data: btoa(data),
				},
			};
		}
		if (
			new URL(url).host === STEPS_SITE &&
			(request.action === "navigate" || request.action === "snapshot" || request.action === "act")
		) {
			if (request.action === "navigate" || !this.#stepsVisits.has(botUser))
				this.#stepsVisits.set(botUser, (this.#stepsVisits.get(botUser) ?? 0) + 100);
			const visit = this.#stepsVisits.get(botUser)!;
			const lines = STEPS_ELEMENTS.map((element, index) => `[${visit + index + 1}] ${element.role} "${element.name}"`);
			if (request.action === "act" && !/^(page|dialog)$/.test(request.ref)) {
				const index = Number(request.ref) - visit - 1;
				const element = STEPS_ELEMENTS[index];
				if (!element)
					return { url, title: "Steps", error: `No element ${request.ref} on the page now: look at the page again.` };
				this.stepsActs.push({
					do: request.do,
					name: element.name,
					...(request.text !== undefined ? { text: request.text } : {}),
				});
				return { url, title: "Steps", snapshot: "(The page did not change.)" };
			}
			return { url, title: "Steps", snapshot: `Page text:\nSteps example\n\nElements:\n${lines.join("\n")}` };
		}
		if (
			new URL(url).host === CHECKOUT_SITE &&
			new URL(url).pathname.startsWith("/checkout") &&
			(request.action === "navigate" || request.action === "snapshot" || request.action === "act")
		) {
			if (request.action === "act" && !/^(page|dialog)$/.test(request.ref)) {
				this.checkoutActs.push({ do: request.do, ref: request.ref });
				return { url, title: "Checkout", snapshot: "(The page did not change.)" };
			}
			return {
				url,
				title: "Checkout",
				snapshot: `URL: ${url}\nTitle: Checkout\nPage text:\nOrder total $23.40\n\nElements:\n[31] textbox "Promo code"\n[32] button "Place your order"`,
			};
		}
		const loaded = page && /<title>([^<]*)<\/title>/i.exec(page.body)?.[1];
		if (loaded) {
			this.#loadedTitles.set(`${botUser} ${url}`, loaded);
			return { url, title: loaded };
		}
		const kept = request.action === "snapshot" ? this.#loadedTitles.get(`${botUser} ${url}`) : undefined;
		if (kept) return { url, title: kept };
		const path = new URL(url).pathname;
		const signIn =
			request.action === "snapshot" && !session.signedIn.includes(new URL(url).origin)
				? path.endsWith("/login")
					? { signIn: "password" as const }
					: path.endsWith("/verify")
						? { signIn: "code" as const }
						: {}
				: {};
		if (request.action === "snapshot" || request.action === "tab")
			return {
				...signIn,
				url,
				title: new URL(url).host,
				snapshot: `Tabs: ${session.tabs.join(", ") || "none"}. Signed in to: ${session.signedIn.join(", ") || "nothing"}.`,
				...(request.action === "snapshot" && request.offset
					? { snapshot: `More of the page from ${request.offset}.` }
					: {}),
			};
		if (request.action === "wait")
			return { url, title: new URL(url).host, snapshot: `"${request.text ?? request.url ?? "load"}" is on the page.` };
		if (request.action === "evaluate")
			return { url, title: new URL(url).host, value: JSON.stringify(`evaluated: ${request.script}`) };
		if (request.action === "screenshot")
			return {
				url,
				title: new URL(url).host,
				image: {
					mimeType: "image/png",
					data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
				},
			};
		if (request.action === "upload")
			return { url, title: new URL(url).host, snapshot: `Uploaded ${request.paths.join(", ")}.` };
		if (request.action === "downloads")
			return {
				url,
				title: new URL(url).host,
				downloads: [...this.files.keys()].filter((path) => path.startsWith(`/home/${botUser}/Downloads/`)),
			};
		const pointer =
			request.action === "act" && (request.do.endsWith("click") || request.do === "hover")
				? { pointer: { x: Number(request.ref) || 0, y: 100 } }
				: {};
		return { url, title: url === "https://shop.example/checkout" ? "Checkout" : new URL(url).host, ...pointer };
	}

	async runSetup(id: string, script: string) {
		this.calls.push(`setup:${id}:${script.length}`);
		return { code: 0, output: "" };
	}
}
