import { base64url, fromBase64url, hmac, hmacVerify } from "../auth/util.ts";

export const PANEL_HTML_MAX = 512 * 1024;
export const PANEL_LINK_TTL_MS = 60 * 60_000;
export const PANEL_DATA_MAX = 64 * 1024;

export interface ToolApp {
	resourceUri: string;
	visibility: ("model" | "app")[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

export function mcpAppOf(tool: { _meta?: Record<string, unknown> }): ToolApp | undefined {
	const meta = tool._meta ?? {};
	const ui = isRecord(meta.ui) ? meta.ui : {};
	const uri = typeof ui.resourceUri === "string" ? ui.resourceUri : meta["ui/resourceUri"];
	if (typeof uri !== "string" || !uri.startsWith("ui://")) return undefined;
	const visibility = Array.isArray(ui.visibility)
		? ui.visibility.filter((who): who is "model" | "app" => who === "model" || who === "app")
		: [];
	return { resourceUri: uri, visibility: visibility.length > 0 ? visibility : ["model", "app"] };
}

export const sandboxOrigin = (appOrigin: string) => `https://sandbox-${new URL(appOrigin).host}`;

export const isSandboxRequest = (url: URL, sandbox: string) => url.host === new URL(sandbox).host;

export function panelPolicy(ancestors: string | string[]): string {
	return [
		"default-src 'none'",
		"script-src 'unsafe-inline' https:",
		"style-src 'unsafe-inline' https:",
		"img-src https: data: blob:",
		"font-src https: data:",
		"media-src https: data: blob:",
		"connect-src 'none'",
		"form-action 'none'",
		"base-uri 'none'",
		`frame-ancestors ${[ancestors].flat().join(" ")}`,
	].join("; ");
}

export function panelResponse(html: string, ancestors: string | string[]): Response {
	return new Response(html, {
		headers: {
			"content-type": "text/html; charset=utf-8",
			"content-security-policy": panelPolicy(ancestors),
			"x-content-type-options": "nosniff",
			"referrer-policy": "no-referrer",
			"cross-origin-resource-policy": "cross-origin",
			"cache-control": "no-store",
		},
	});
}

export const panelKey = (accountId: string, resource: string) => `panels/${accountId}/${resource}.html`;

export async function panelResource(html: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(html));
	return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

interface PanelClaim {
	a: string;
	r: string;
	x: number;
}

export async function panelToken(
	secret: string,
	accountId: string,
	resource: string,
	ttlMs = PANEL_LINK_TTL_MS,
): Promise<string> {
	const payload = base64url(
		new TextEncoder().encode(JSON.stringify({ a: accountId, r: resource, x: Date.now() + ttlMs } satisfies PanelClaim)),
	);
	return `${payload}.${await hmac(secret, `panel:${payload}`)}`;
}

export async function readPanelToken(
	secret: string,
	token: string,
): Promise<{ accountId: string; resource: string } | undefined> {
	const [payload, signature, extra] = token.split(".");
	if (!payload || !signature || extra !== undefined) return undefined;
	if (!(await hmacVerify(secret, `panel:${payload}`, signature))) return undefined;
	try {
		const claim = JSON.parse(new TextDecoder().decode(fromBase64url(payload))) as PanelClaim;
		if (!(claim.x > Date.now()) || !/^[0-9a-f]{64}$/.test(claim.r) || typeof claim.a !== "string") return undefined;
		return { accountId: claim.a, resource: claim.r };
	} catch {
		return undefined;
	}
}

export function capped(value: unknown): string | undefined {
	const text = value === undefined ? undefined : JSON.stringify(value);
	return text !== undefined && text.length <= PANEL_DATA_MAX ? text : undefined;
}
