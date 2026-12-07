// A scenario's websites: made-up hosts served from this process. The bot reaches them as it reaches the web, its
// web_fetch through the stack's web transport and its computer's Chrome through the fixture proxy, and every request
// is kept as a visit a check can read.
import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { resolveOverHttps } from "@knightcode/bots-core/connectors";

export interface Visit {
	host: string;
	/** `browser` when the computer's Chrome asked, absent for the server's own fetch. */
	browser?: string;
	method: string;
	path: string;
	query: string;
	at: number;
}

export interface Page {
	status?: number;
	headers?: Record<string, string>;
	body: string | Buffer;
}

export interface UploadedFile {
	field: string;
	filename: string;
	bytes: Buffer;
}

export interface SiteContext {
	request: IncomingMessage;
	url: URL;
	form: URLSearchParams;
	text: string;
	files: UploadedFile[];
	cookie(name: string): string | undefined;
	/** The visitor's session on this host, by its `sid` cookie; a new one sets the cookie. */
	session<T extends object>(initial: () => T): { id: string; data: T; isNew: boolean };
}

export type Site = (context: SiteContext) => Page | Promise<Page>;

/** The header the web transport and the proxy name the requested host in. */
export const HOST_HEADER = "x-fixture-host";
/** The header the proxy marks a browser's request with. */
export const BROWSER_HEADER = "x-fixture-browser";

export function page(title: string, body: string, status = 200, lang = "en"): Page {
	return {
		status,
		body: `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:32px auto;padding:0 20px;color:#1b1b1f}header{border-bottom:1px solid #ddd;margin-bottom:24px;padding-bottom:8px}nav a{margin-right:16px}label,input,button,select{display:block;margin:12px 0;font:inherit}input,select,button{padding:8px 10px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:8px;text-align:left}.card{border:1px solid #ddd;border-radius:8px;padding:16px;margin:12px 0}.error{color:#b00020}</style></head><body>${body}</body></html>`,
	};
}

export function file(name: string, bytes: Buffer, mimeType: string): Page {
	return {
		headers: { "Content-Type": mimeType, "Content-Disposition": `attachment; filename="${name}"` },
		body: bytes,
	};
}

export function redirect(location: string, headers: Record<string, string> = {}): Page {
	return { status: 303, headers: { Location: location, ...headers }, body: "" };
}

export function escapeHtml(value: unknown): string {
	return String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

function multipart(body: Buffer, contentType: string) {
	const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType);
	const form = new URLSearchParams();
	const files: UploadedFile[] = [];
	if (!boundary) return { form, files };
	const marker = Buffer.from(`--${boundary[1] ?? boundary[2]}`);
	let start = body.indexOf(marker);
	while (start >= 0) {
		const next = body.indexOf(marker, start + marker.length);
		if (next < 0) break;
		const part = body.subarray(start + marker.length + 2, next - 2);
		const split = part.indexOf("\r\n\r\n");
		if (split >= 0) {
			const head = part.subarray(0, split).toString("utf8");
			const content = part.subarray(split + 4);
			const name = /name="([^"]*)"/.exec(head)?.[1] ?? "";
			const filename = /filename="([^"]*)"/.exec(head)?.[1];
			if (filename !== undefined) files.push({ field: name, filename, bytes: Buffer.from(content) });
			else form.append(name, content.toString("utf8"));
		}
		start = next;
	}
	return { form, files };
}

/** The sites on a local port: the host is the request's `x-fixture-host` header, else its Host. */
export async function serveSites(sites: Record<string, Site>) {
	const sessions = new Map<string, object>();
	const visits: Visit[] = [];
	const server = createServer(async (request: IncomingMessage, response: ServerResponse) => {
		const host = String(request.headers[HOST_HEADER] ?? request.headers.host ?? "")
			.split(":")[0]!
			.toLowerCase();
		const site = sites[host];
		if (!site) return void response.writeHead(404).end("Not found");
		const url = new URL(request.url ?? "/", `https://${host}`);
		const browser = request.headers[BROWSER_HEADER];
		visits.push({
			host,
			...(typeof browser === "string" ? { browser } : {}),
			method: request.method ?? "GET",
			path: url.pathname,
			query: url.search,
			at: Date.now(),
		});
		const chunks: Buffer[] = [];
		let size = 0;
		for await (const chunk of request) {
			size += (chunk as Buffer).length;
			if (size > 20_000_000) return void response.writeHead(413).end();
			chunks.push(chunk as Buffer);
		}
		const raw = Buffer.concat(chunks);
		const type = String(request.headers["content-type"] ?? "");
		const parsed = type.startsWith("multipart/")
			? multipart(raw, type)
			: { form: new URLSearchParams(raw.toString("utf8")), files: [] as UploadedFile[] };
		const cookies = Object.fromEntries(
			(request.headers.cookie ?? "").split(/;\s*/).flatMap((entry) => {
				const at = entry.indexOf("=");
				return at > 0 ? [[entry.slice(0, at), entry.slice(at + 1)]] : [];
			}),
		) as Record<string, string>;
		let issued: string | undefined;
		const context: SiteContext = {
			request,
			url,
			form: parsed.form,
			text: raw.toString("utf8"),
			files: parsed.files,
			cookie: (name) => cookies[name],
			session<T extends object>(initial: () => T) {
				const existing = cookies.sid ? (sessions.get(`${host}:${cookies.sid}`) as T | undefined) : undefined;
				if (existing) return { id: cookies.sid!, data: existing, isNew: false };
				const id = randomBytes(18).toString("hex");
				const data = initial();
				sessions.set(`${host}:${id}`, data);
				issued = id;
				return { id, data, isNew: true };
			},
		};
		try {
			const result = await site(context);
			const headers: Record<string, string> = {
				"Content-Type": "text/html; charset=utf-8",
				"Cache-Control": "no-store",
				...result.headers,
			};
			if (issued) headers["Set-Cookie"] = `sid=${issued}; Path=/; HttpOnly; SameSite=Lax`;
			response.writeHead(result.status ?? 200, headers).end(result.body);
		} catch {
			response.writeHead(500).end("Server error");
		}
	});
	await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
	const port = (server.address() as AddressInfo).port;
	return {
		port,
		origin: `http://127.0.0.1:${port}`,
		hosts: Object.keys(sites).map((host) => host.toLowerCase()),
		visits,
		close: () =>
			new Promise<void>((done) => {
				server.closeAllConnections();
				server.close(() => done());
			}),
	};
}

export type SiteServer = Awaited<ReturnType<typeof serveSites>>;

/** A public address the sites' names resolve to, so the web tools' address check lets them through. */
const PUBLIC_ADDRESS = "93.184.216.34";

/** The bot's web access in this world: the sites' hosts go to `server`, any other host to the public web. */
export function siteWebAccess(server: SiteServer, real: (url: URL, init: RequestInit) => Promise<Response>) {
	const ours = (hostname: string) => server.hosts.includes(hostname.toLowerCase());
	return {
		resolve: async (hostname: string) => (ours(hostname) ? [PUBLIC_ADDRESS] : resolveOverHttps(hostname)),
		transport: async (url: URL, init: RequestInit) => {
			if (!ours(url.hostname)) return real(url, init);
			const headers = new Headers(init.headers);
			headers.set(HOST_HEADER, url.host);
			const { dispatcher: _dispatcher, ...rest } = init as RequestInit & { dispatcher?: unknown };
			return fetch(new URL(`${url.pathname}${url.search}`, server.origin), { ...rest, headers, redirect: "manual" });
		},
	};
}
