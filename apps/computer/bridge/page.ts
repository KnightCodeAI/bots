import { readdirSync, statSync } from "node:fs";
import type { CDPSession } from "playwright-core";

export type ActKind =
	| "click"
	| "double_click"
	| "right_click"
	| "type"
	| "select"
	| "press"
	| "hover"
	| "scroll"
	| "check"
	| "uncheck"
	| "drag";

export type BrowserRequest =
	| { action: "snapshot"; offset?: number; selector?: string; element?: string; keys?: boolean }
	| { action: "navigate"; url: string; newTab?: boolean }
	| { action: "act"; ref: string; do: ActKind; text?: string; to?: string; expect?: { role: string; name: string } }
	| { action: "fill"; ref: string; secret: string }
	| { action: "location" }
	| { action: "dialog"; accept: boolean; text?: string }
	| { action: "tabs" }
	| { action: "tab"; id: string; close?: boolean }
	| { action: "wait"; text?: string; url?: string; ms?: number }
	| { action: "evaluate"; script: string }
	| { action: "screenshot"; ref?: string }
	| { action: "upload"; ref: string; paths: string[] }
	| { action: "downloads" }
	| { action: "record"; stop?: boolean }
	| { action: "point"; x: number; y: number; press?: boolean }
	| { action: "signOut"; site: string };

const SNAPSHOT_LINES = 400;
const SNAPSHOT_TEXT = 8_000;
const FRAME_TEXT = 1_500;
const CHANGES_TEXT = 3_000;
const VALUE_TEXT = 16_000;
const WAIT_MAX_MS = 30_000;
const SETTLE_MS = 2_000;
const PAGE_READY = `document.readyState === "complete" || ((entry) => entry !== undefined && entry.domContentLoadedEventEnd > 0 && performance.now() - entry.domContentLoadedEventEnd >= ${SETTLE_MS})(performance.getEntriesByType("navigation")[0])`;

async function pageReady(send: Send): Promise<boolean> {
	const ready = await send("Runtime.evaluate", { expression: PAGE_READY, returnByValue: true }).catch(() => undefined);
	return ready?.result?.value === true;
}

/** Keys a model names, as DevTools key events (Enter must carry its text to submit forms). */
const KEYS: Record<string, { key: string; code: string; keyCode: number; text?: string }> = {
	Enter: { key: "Enter", code: "Enter", keyCode: 13, text: "\r" },
	Tab: { key: "Tab", code: "Tab", keyCode: 9 },
	Escape: { key: "Escape", code: "Escape", keyCode: 27 },
	Backspace: { key: "Backspace", code: "Backspace", keyCode: 8 },
	Delete: { key: "Delete", code: "Delete", keyCode: 46 },
	ArrowDown: { key: "ArrowDown", code: "ArrowDown", keyCode: 40 },
	ArrowUp: { key: "ArrowUp", code: "ArrowUp", keyCode: 38 },
	ArrowLeft: { key: "ArrowLeft", code: "ArrowLeft", keyCode: 37 },
	ArrowRight: { key: "ArrowRight", code: "ArrowRight", keyCode: 39 },
	PageDown: { key: "PageDown", code: "PageDown", keyCode: 34 },
	PageUp: { key: "PageUp", code: "PageUp", keyCode: 33 },
	Home: { key: "Home", code: "Home", keyCode: 36 },
	End: { key: "End", code: "End", keyCode: 35 },
	Space: { key: " ", code: "Space", keyCode: 32, text: " " },
};

type AxNode = {
	ignored?: boolean;
	role?: { value?: string };
	name?: { value?: string };
	backendDOMNodeId?: number;
};

type FrameTree = { frame: { id: string; url: string; loaderId: string }; childFrames?: FrameTree[] };

const SKIP_ROLES = new Set(["generic", "none", "InlineTextBox", "LineBreak", "RootWebArea", "StaticText"]);

const PAYMENT_HOSTS = /(^|\.)(stripe\.com|stripe\.network|braintreegateway\.com|braintree-api\.com|adyen\.com|paypal\.com|checkout\.com|squareup\.com|klarna\.com)$/i;

const CHALLENGE_FRAMES = /(^|\.)(challenges\.cloudflare\.com|hcaptcha\.com|recaptcha\.net)$|(^|\.)google\.com\/recaptcha/i;
const CHALLENGE_WORDS =
	/verify (?:that )?you(?:'| a)?re (?:a )?human|confirm (?:that )?you(?:'| a)?re (?:a )?human|i(?:'|’)m not a robot|prove (?:that )?you(?:'| a)?re (?:a )?human|complete (?:the|this) (?:captcha|security check)|checking (?:if the site connection is secure|your browser)|select all (?:images|squares) with|press (?:&|and) hold/i;

const CODE_FIELDS =
	'input[autocomplete="one-time-code"],input[name*="otp" i],input[id*="otp" i],input[name*="totp" i],input[name*="2fa" i],input[id*="2fa" i],input[name*="twofa" i],input[id*="twofa" i],input[name*="mfa" i],input[id*="mfa" i]';

const BOT_BLOCK =
	/unusual traffic|automated (?:queries|requests|traffic|access)|blocked by (?:network|our) security|(?:request|access) (?:was |has been )?(?:blocked|denied)|bot (?:detection|protection|traffic)|suspicious (?:activity|traffic)|too many requests|you have been (?:rate[- ]limited|blocked)|for your security,? this request could not be completed|sorry, you have been blocked/i;

export function blockOf(title: string, text: string, status: number, frames: readonly string[]): string | undefined {
	const short = text.length < 2_000;
	if (/attention required! \| cloudflare/i.test(title) || (short && /sorry, you have been blocked/i.test(text)))
		return "Cloudflare blocks this visit (\"Sorry, you have been blocked\").";
	if (/^access denied$/i.test(title.trim()) && /you don't have permission to access|reference #\d/i.test(text))
		return "The site's firewall denies access.";
	if (/incapsula incident id/i.test(text)) return "The site's firewall blocks this visit.";
	if (frames.some((url) => CHALLENGE_FRAMES.test(hostAndPath(url)))) return undefined;
	const said = short ? BOT_BLOCK.exec(`${title}\n${text}`)?.[0] : undefined;
	if (said) return `The page refuses the visit ("${said}").`;
	if (text.length < 600 && (status === 403 || status === 429))
		return `The site answered ${status} (${status === 429 ? "too many requests" : "forbidden"}).`;
	return undefined;
}

export function challengeOf(title: string, text: string, frames: readonly string[]): string | undefined {
	if (/^just a moment\.{0,3}$/i.test(title.trim()))
		return "The site shows a Cloudflare check before the page.";
	if (frames.some((url) => CHALLENGE_FRAMES.test(hostAndPath(url)))) return "The page holds a CAPTCHA.";
	if (CHALLENGE_WORDS.test(text.slice(0, 4_000))) return "The page asks to prove a person is there.";
	return undefined;
}

const hostAndPath = (url: string) => {
	try {
		const parsed = new URL(url);
		return `${parsed.hostname}${parsed.pathname}`;
	} catch {
		return "";
	}
};

const hostOf = (url: string) => {
	try {
		return new URL(url).hostname;
	} catch {
		return "";
	}
};

async function responseStatus(send: Send): Promise<number> {
	try {
		const evaluated = await send("Runtime.evaluate", {
			expression: 'performance.getEntriesByType("navigation")[0]?.responseStatus ?? 0',
			returnByValue: true,
		});
		return Number(evaluated.result.value) || 0;
	} catch {
		return 0;
	}
}

async function pageInfo(send: Send) {
	const evaluated = await send("Runtime.evaluate", { expression: "JSON.stringify([location.href, document.title])", returnByValue: true });
	const [url, title] = JSON.parse(evaluated.result.value as string) as [string, string];
	return { url, title };
}

async function center(send: Send, backendNodeId: number) {
	await send("DOM.scrollIntoViewIfNeeded", { backendNodeId });
	const { model } = await send("DOM.getBoxModel", { backendNodeId });
	const quad = model.content as number[];
	return { x: (quad[0]! + quad[4]!) / 2, y: (quad[1]! + quad[5]!) / 2 };
}

async function onScreen(send: Send, x: number, y: number) {
	const { result } = await send("Runtime.evaluate", {
		expression: "JSON.stringify([screenX, screenY, outerWidth - innerWidth, outerHeight - innerHeight, devicePixelRatio])",
		returnByValue: true,
	});
	const [left, top, frameX, frameY, ratio] = JSON.parse(result.value as string) as number[];
	const side = frameX! / 2;
	return { x: Math.round((left! + side + x) * ratio!), y: Math.round((top! + frameY! - side + y) * ratio!) };
}

const MEANT_ELEMENT = `function () {
	let node = this.nodeType === 1 ? this : this.parentElement;
	const meant = "a,button,input,select,textarea,summary,label,[role],[onclick],img,h1,h2,h3,h4,h5,h6,li,td,th";
	for (let at = node, depth = 0; at && depth < 6; at = at.parentElement, depth++) if (at.matches(meant)) return at;
	return node;
}`;

const ELEMENT_DETAILS = `function () {
	const unique = (selector) => { try { return document.querySelectorAll(selector).length === 1; } catch { return false; } };
	let selector = "";
	if (this.id && unique("#" + CSS.escape(this.id))) selector = "#" + CSS.escape(this.id);
	else {
		const parts = [];
		for (let at = this; at && at.nodeType === 1 && parts.length < 5; at = at.parentElement) {
			if (at.id && unique("#" + CSS.escape(at.id))) { parts.unshift("#" + CSS.escape(at.id)); break; }
			const same = at.parentElement ? [...at.parentElement.children].filter((child) => child.tagName === at.tagName) : [];
			parts.unshift(at.tagName.toLowerCase() + (same.length > 1 ? ":nth-of-type(" + (same.indexOf(at) + 1) + ")" : ""));
		}
		selector = parts.join(" > ");
	}
	// A password, or a field the vault filled, never has its value read.
	const secret = this.matches("[type=password],[data-kb-masked]") || this.closest("[data-kb-masked]");
	const text = secret ? "" : (this.innerText || this.value || this.alt || this.placeholder || "").replace(/\\s+/g, " ").trim().slice(0, 200);
	return JSON.stringify({ selector, text });
}`;

async function describeElement(send: Send, objectId: string) {
	const { node } = await send("DOM.describeNode", { objectId });
	const details = await send("Runtime.callFunctionOn", { objectId, functionDeclaration: ELEMENT_DETAILS, returnByValue: true });
	const { selector, text } = JSON.parse(String(details.result?.value || "{}")) as { selector?: string; text?: string };
	const ref = node.backendNodeId as number;
	const { nodes } = (await send("Accessibility.getPartialAXTree", { backendNodeId: ref, fetchRelatives: false }).catch(() => ({ nodes: [] }))) as {
		nodes: AxNode[];
	};
	const ax = nodes.find((item) => item.backendDOMNodeId === ref) ?? nodes[0];
	const role = ax?.role?.value && !SKIP_ROLES.has(ax.role.value) ? ax.role.value : String(node.localName ?? "element");
	const name = (ax?.name?.value ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
	return { ref: String(ref), role, name: name || (text ?? "").slice(0, 80), ...(selector ? { selector } : {}), ...(text ? { text } : {}) };
}

const PRESSED_ELEMENT = `function () {
	const pressable = "a[href],button,input,select,textarea,summary,label,[role=button],[role=link],[role=menuitem],[role=checkbox],[role=radio],[role=switch],[role=tab],[role=option]";
	const start = this.nodeType === 1 ? this : (this.parentElement ?? this.getRootNode().host ?? null);
	for (let at = start; at; at = at.getRootNode().host) {
		const found = at.closest(pressable);
		if (found) return found.localName === "label" && found.control ? found.control : found;
	}
	return start;
}`;

const FOCUSED_ELEMENT = `(() => {
	if (!document.hasFocus()) return null;
	let at = document.activeElement;
	for (;;) {
		let inner = at?.shadowRoot?.activeElement;
		try { inner ??= at?.contentDocument?.activeElement; } catch {}
		if (!inner || inner.localName === "body") break;
		at = inner;
	}
	return !at || at === document.body || at === document.documentElement ? null : at;
})()`;

const SUBMIT_ELEMENT = `function () {
	return this.form?.querySelector("button:not([type=button]):not([type=reset]),input[type=submit],input[type=image]") ?? null;
}`;

const SHOWN_FRAMES = `JSON.stringify([...document.querySelectorAll("iframe")].flatMap((frame) => {
	const box = frame.getBoundingClientRect();
	return box.width >= 200 && box.height >= 100 && getComputedStyle(frame).visibility !== "hidden" ? [frame.src] : [];
}))`;

export const CHANGED_CONTROL =
	"Nothing was pressed: something else is at that place now, or the control changed. Look at the page again.";

async function apart(send: Send) {
	const { frame } = ((await send("Page.getFrameTree")) as { frameTree: { frame: { id: string; url: string; urlFragment?: string } } }).frameTree;
	const { executionContextId } = await send("Page.createIsolatedWorld", { frameId: frame.id, worldName: "kb-read" });
	const { result } = await send("Runtime.evaluate", { contextId: executionContextId, expression: `JSON.stringify([document.title, ${SHOWN_FRAMES}])`, returnByValue: true });
	const [title, shown] = JSON.parse(String(result?.value || '["","[]"]')) as [string, string];
	const frames = (JSON.parse(shown) as string[]).map(hostOf).filter(Boolean);
	return { contextId: executionContextId, info: { url: `${frame.url}${frame.urlFragment ?? ""}`, title, ...(frames.length ? { frames } : {}) } };
}

async function controlOf(send: Send, contextId: number, backendNodeId: number) {
	const { object } = await send("DOM.resolveNode", { backendNodeId, executionContextId: contextId }).catch(() => send("DOM.resolveNode", { backendNodeId }));
	const { result } = await send("Runtime.callFunctionOn", { objectId: object.objectId, functionDeclaration: PRESSED_ELEMENT });
	return result.objectId ? describeControl(send, result.objectId) : undefined;
}

async function describeControl(send: Send, objectId: string) {
	const { role, name, ref, text } = await describeElement(send, objectId);
	const { result } = await send("Runtime.callFunctionOn", { objectId, functionDeclaration: 'function () { return this.localName === "iframe" ? this.src : ""; }', returnByValue: true });
	const frame = hostOf(String(result?.value ?? ""));
	return { ref, role, name, ...(text && text !== name ? { text } : {}), ...(frame ? { frame } : {}) };
}

async function nodeAt(send: Send, x: number, y: number, through = false): Promise<number> {
	const { cssLayoutViewport: scrolled } = (await send("Page.getLayoutMetrics")) as { cssLayoutViewport: { pageX: number; pageY: number } };
	const found = await send("DOM.getNodeForLocation", {
		x: Math.round(x + scrolled.pageX),
		y: Math.round(y + scrolled.pageY),
		...(through ? { ignorePointerEventsNone: true } : {}),
	});
	return found.backendNodeId as number;
}

async function controlAt(send: Send, contextId: number, x: number, y: number) {
	return controlOf(send, contextId, await nodeAt(send, x, y));
}

async function holdingFocus(send: Send, backendNodeId: number) {
	const { object } = await send("DOM.resolveNode", { backendNodeId });
	const { result } = await send("Runtime.callFunctionOn", { objectId: object.objectId, functionDeclaration: "function () { return this.getRootNode().activeElement === this; }", returnByValue: true });
	return result.value === true ? describeElement(send, object.objectId!) : undefined;
}

async function withSubmit(send: Send, objectId: string) {
	const control = await describeControl(send, objectId);
	const { result } = await send("Runtime.callFunctionOn", { objectId, functionDeclaration: SUBMIT_ELEMENT });
	if (!result.objectId) return control;
	const { role, name, text } = await describeElement(send, result.objectId);
	return { ...control, submits: { role, name, ...(text && text !== name ? { text } : {}) } };
}

export async function focusedControl(send: Send) {
	const { contextId, info } = await apart(send);
	const { result } = await send("Runtime.evaluate", { contextId, expression: FOCUSED_ELEMENT });
	return { ...info, ...(result.objectId ? { element: await withSubmit(send, result.objectId) } : {}) };
}

export async function pressedControl(send: Send, screenX: number, screenY: number) {
	await send("DOM.getDocument", { depth: 0 });
	const { contextId, info } = await apart(send);
	const spot = await pageSpot(send, screenX, screenY);
	if (!spot) return { ...info, error: "That spot is not on the page." };
	const element = await controlAt(send, contextId, spot.x, spot.y).catch(() => undefined);
	return { ...info, ...(element ? { element } : {}) };
}

async function elementAt(send: Send, user: string, ref: string, keys: boolean) {
	const { contextId, info } = await apart(send);
	if (ref === "page") return info;
	const backendNodeId = Number(ref);
	if (!Number.isInteger(backendNodeId)) return { ...info, error: "Unknown ref; take a new browser_snapshot." };
	if (await staleRef(send, user, backendNodeId)) return { ...(await snapshot(send, user)), error: STALE_REF };
	try {
		if (keys) {
			const { object } = await send("DOM.resolveNode", { backendNodeId, executionContextId: contextId }).catch(() => send("DOM.resolveNode", { backendNodeId }));
			return { ...info, element: await withSubmit(send, object.objectId!) };
		}
		const { x, y } = await center(send, backendNodeId);
		const element = await controlAt(send, contextId, x, y);
		return { ...info, ...(element ? { element } : {}) };
	} catch (error) {
		return { ...info, error: `The step could not start (${error instanceof Error ? error.message : String(error)}).` };
	}
}

async function pageSpot(send: Send, screenX: number, screenY: number): Promise<{ x: number; y: number } | undefined> {
	const { result } = await send("Runtime.evaluate", {
		expression: "JSON.stringify([screenX, screenY, outerWidth - innerWidth, outerHeight - innerHeight, devicePixelRatio, innerWidth, innerHeight])",
		returnByValue: true,
	});
	const [left, top, frameX, frameY, ratio, width, height] = JSON.parse(result.value as string) as number[];
	const side = frameX! / 2;
	const x = screenX / ratio! - left! - side;
	const y = screenY / ratio! - top! - frameY! + side;
	return x < 0 || y < 0 || x > width! || y > height! ? undefined : { x, y };
}

async function pointedAt(send: Send, screenX: number, screenY: number) {
	const info = await pageInfo(send);
	const spot = await pageSpot(send, screenX, screenY);
	if (!spot) return { ...info, error: "That spot is not on the page in the bot's browser (it may be Chrome's own bar, or the desktop)." };
	const { x, y } = spot;
	await send("DOM.getDocument", { depth: 0 });
	let backendNodeId: number;
	try {
		backendNodeId = await nodeAt(send, x, y, true);
	} catch {
		return { ...info, error: "Nothing on the page is there." };
	}
	const { object } = await send("DOM.resolveNode", { backendNodeId });
	const { result: meant } = await send("Runtime.callFunctionOn", { objectId: object.objectId, functionDeclaration: MEANT_ELEMENT });
	return { ...info, element: await describeElement(send, meant.objectId!) };
}

export type Send = CDPSession["send"];

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const STALE_REF = "That ref is from an older version of the page, so nothing was done. Use a ref from the page below.";

const snapshotDocuments = new Map<string, string>();
const filledDocuments = new Map<string, string>();
const lastSnapshots = new Map<string, { document: string; lines: string[] }>();
const DIFF_TEXT = 200_000;

const documentId = async (send: Send): Promise<string> => (await send("Page.getFrameTree")).frameTree.frame.loaderId;

export function forgetPage(user: string): void {
	snapshotDocuments.delete(user);
	lastSnapshots.delete(user);
}

async function staleRef(send: Send, user: string, backendNodeId: number): Promise<boolean> {
	const seen = snapshotDocuments.get(user);
	if (seen !== undefined && seen !== (await documentId(send))) return true;
	try {
		const { object } = await send("DOM.resolveNode", { backendNodeId });
		const { result } = await send("Runtime.callFunctionOn", {
			objectId: object.objectId,
			functionDeclaration: "function () { return this.isConnected; }",
			returnByValue: true,
		});
		return result.value !== true;
	} catch {
		return true;
	}
}

function elementLines(nodes: readonly AxNode[], prefix = ""): string[] {
	const lines: string[] = [];
	for (const node of nodes) {
		const role = node.role?.value ?? "";
		const name = (node.name?.value ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
		if (node.ignored || SKIP_ROLES.has(role) || node.backendDOMNodeId === undefined) continue;
		if (!name && !["textbox", "combobox", "searchbox", "checkbox", "radio", "button", "link"].includes(role)) continue;
		lines.push(`${prefix}[${node.backendDOMNodeId}] ${role}${name ? ` "${name}"` : ""}`);
	}
	return lines;
}

function childFrames(tree: FrameTree): FrameTree["frame"][] {
	return (tree.childFrames ?? []).flatMap((child) => [child.frame, ...childFrames(child)]);
}

async function frameText(send: Send, frameId: string): Promise<string | undefined> {
	try {
		const { executionContextId } = await send("Page.createIsolatedWorld", { frameId, worldName: "kb-read" });
		const { result } = await send("Runtime.evaluate", {
			contextId: executionContextId,
			expression: `(document.body ? document.body.innerText : "").replace(/\\n{3,}/g, "\\n\\n").slice(0, ${FRAME_TEXT})`,
			returnByValue: true,
		});
		return String(result?.value ?? "").trim();
	} catch {
		return undefined;
	}
}

async function snapshot(send: Send, user: string, request: { offset?: number; selector?: string } = {}) {
	const document = await documentId(send);
	const { nodes } = (await send("Accessibility.getFullAXTree")) as { nodes: AxNode[] };
	const lines = elementLines(nodes);
	const offset = Math.max(0, Math.floor(request.offset ?? 0));
	const { result } = await send("Runtime.evaluate", {
		expression: `(() => {
			const root = ${request.selector ? `document.querySelector(${JSON.stringify(request.selector)})` : "document.body"};
			if (!root) return JSON.stringify({ missing: true });
			const all = (root.innerText || "").replace(/\\n{3,}/g, "\\n\\n");
			// A sign-in the page shows: a password box, else a box for a one-time code.
			const shown = (el) => {
				const box = el.getBoundingClientRect();
				const style = getComputedStyle(el);
				return box.width > 1 && box.height > 1 && style.visibility !== "hidden" && style.display !== "none";
			};
			const password = [...document.querySelectorAll("input[type=password]")].some(shown);
			const code = !password && [...document.querySelectorAll(${JSON.stringify(CODE_FIELDS)})].some(shown);
			const signIn = password ? "password" : code ? "code" : "";
			return JSON.stringify({ text: all.slice(${offset}, ${offset + SNAPSHOT_TEXT}), total: all.length, all: all.slice(0, ${DIFF_TEXT}), signIn });
		})()`,
		returnByValue: true,
	});
	const read = JSON.parse(String(result?.value || "{}")) as {
		text?: string;
		total?: number;
		all?: string;
		missing?: boolean;
		signIn?: "password" | "code" | "";
	};
	if (read.missing) return { ...(await pageInfo(send)), error: `Nothing on the page matches the selector ${request.selector}.` };
	const words = (read.text ?? "").trim();
	const more = Math.max(0, (read.total ?? 0) - offset - SNAPSHOT_TEXT);
	const tree = (await send("Page.getFrameTree")).frameTree as FrameTree;
	const frames = childFrames(tree);
	const frameParts: string[] = [];
	for (const frame of frames.slice(0, 10)) {
		const host = hostOf(frame.url);
		if (!host || frame.url === "about:blank") continue;
		if (PAYMENT_HOSTS.test(host)) {
			frameParts.push(`Frame from ${host}: a payment form; the owner enters card details, so ask them to take over.`);
			continue;
		}
		let inner: string[] | undefined;
		try {
			inner = elementLines(((await send("Accessibility.getFullAXTree", { frameId: frame.id })) as { nodes: AxNode[] }).nodes, "  ");
		} catch {
			inner = undefined;
		}
		const said = inner === undefined ? undefined : await frameText(send, frame.id);
		frameParts.push(
			inner === undefined
				? `Frame from ${host} (another site's page inside this one; its parts cannot be listed here: open ${frame.url} to work in it).`
				: [`Frame from ${host}:`, ...(said ? [`  Text: ${said.replace(/\n/g, "\n  ")}`] : []), ...inner.slice(0, 80)].join("\n"),
		);
	}
	const capped = lines.length > SNAPSHOT_LINES ? [...lines.slice(0, SNAPSHOT_LINES), "…(more elements; scroll or read one part of the page to see others)"] : lines;
	const info = await pageInfo(send);
	const frameUrls = frames.map((frame) => frame.url);
	const status = await responseStatus(send);
	const blocked = blockOf(info.title, words, status, frameUrls);
	const challenge = blocked ? undefined : challengeOf(info.title, words, frameUrls);
	const textOnly = offset > 0 || Boolean(request.selector);
	const text = [
		words ? `Page text${offset ? ` (from character ${offset})` : ""}${request.selector ? ` (${request.selector})` : ""}:\n${words}\n` : "",
		...(textOnly ? [] : [`Elements:\n${capped.join("\n")}`, ...(frameParts.length ? ["", ...frameParts] : [])]),
	]
		.filter(Boolean)
		.join("\n");
	snapshotDocuments.set(user, document);
	if (!textOnly) lastSnapshots.set(user, { document, lines: [...(read.all ?? "").split("\n"), ...capped, ...frameParts.flatMap((part) => part.split("\n"))] });
	return {
		...info,
		snapshot: text,
		...(more ? { more: offset + SNAPSHOT_TEXT } : {}),
		...(challenge ? { challenge } : {}),
		...(blocked ? { blocked } : {}),
		...(read.signIn ? { signIn: read.signIn } : {}),
	};
}

async function afterStep(send: Send, user: string) {
	const before = lastSnapshots.get(user);
	const page = await snapshot(send, user);
	if ("error" in page || !before || before.document !== (await documentId(send))) {
		return page;
	}
	const now = lastSnapshots.get(user)!.lines;
	const was = new Set(before.lines);
	const kept = new Set(now);
	const shown = (line: string) => (line.length > 300 ? `${line.slice(0, 300)}…` : line);
	const added = now.filter((line) => line.trim() && !was.has(line));
	const removed = [...was].filter((line) => line.trim() && !kept.has(line));
	if (added.length === 0 && removed.length === 0) return { ...page, snapshot: "(The page did not change.)" };
	const changes = [...added.map((line) => `+ ${shown(line)}`), ...removed.map((line) => `- ${shown(line)}`)].join("\n");
	if (changes.length > page.snapshot.length * 0.65) {
		return page;
	}
	return {
		...page,
		snapshot: `Changes on the page (+ new, - gone; refs not shown are as before):\n${changes.length > CHANGES_TEXT ? `${changes.slice(0, CHANGES_TEXT)}\n…(more changes: read the page)` : changes}`,
	};
}

export const downloadsDir = (user: string) => `/home/${user}/Downloads`;

export function downloadedFiles(user: string): string[] {
	try {
		const dir = downloadsDir(user);
		return readdirSync(dir)
			.filter((name) => !name.endsWith(".crdownload") && !name.startsWith("."))
			.map((name) => ({ path: `${dir}/${name}`, at: statSync(`${dir}/${name}`).mtimeMs }))
			.sort((a, b) => b.at - a.at)
			.slice(0, 30)
			.map((file) => file.path);
	} catch {
		return [];
	}
}

async function newDownloads(user: string, before: ReadonlySet<string>): Promise<string[]> {
	const inProgress = () => {
		try {
			return readdirSync(downloadsDir(user)).some((name) => name.endsWith(".crdownload"));
		} catch {
			return false;
		}
	};
	for (let i = 0; i < 20 && inProgress(); i++) await sleep(250);
	return downloadedFiles(user).filter((file) => !before.has(file));
}

export function uploadable(user: string, path: string): boolean {
	if (!path.startsWith("/") || path.split("/").includes("..")) return false;
	return path.startsWith(`/home/${user}/`) || path.startsWith("/home/shared/") || path.startsWith("/tmp/");
}

export type PendingAuth = { url: string; realm: string; username?: string; answer(username: string, password: string): Promise<void> };
export const pendingAuths = new Map<string, PendingAuth>();

export function authNeeded(auth: PendingAuth): string {
	return `The site ${hostOf(auth.url)} asks for its own username and password${auth.realm ? ` ("${auth.realm}")` : ""} before it shows the page. Fill them from the vault with browser_act ref "auth:username" and then ref "auth:password" (vaultItem and field), or ask the owner with request_takeover: the site's sign-in box then shows on the screen.`;
}

export async function pageAction(send: Send, user: string, request: BrowserRequest) {
	await send("DOM.getDocument", { depth: 0 });
	switch (request.action) {
		case "signOut":
			return signOut(send, request.site);
		case "location": {
			const auth = pendingAuths.get(user);
			return auth ? { url: auth.url, title: "" } : pageInfo(send);
		}
		case "dialog":
			return { error: "No dialog is open on the page." };
		case "navigate": {
			forgetPage(user);
			let started: Promise<unknown> = Promise.resolve();
			if (request.url === "back") await send("Runtime.evaluate", { expression: "history.back()" });
			else if (!/^https?:\/\//i.test(request.url)) return { error: "Only http and https addresses can be opened." };
			else started = send("Page.navigate", { url: request.url }).catch(() => undefined);
			let navigated = false;
			void started.then(() => (navigated = true));
			pendingAuths.delete(user);
			for (let i = 0; i < 100; i++) {
				if (navigated && (await pageReady(send))) break;
				await sleep(150);
			}
			const auth = pendingAuths.get(user);
			if (auth) return { url: auth.url, title: "", error: authNeeded(auth) };
			return pageInfo(send);
		}
		case "snapshot":
			return request.element === undefined ? snapshot(send, user, request) : elementAt(send, user, request.element, request.keys === true);
		case "wait": {
			const until = Date.now() + Math.min(Math.max(request.ms ?? 10_000, 0), WAIT_MAX_MS);
			const check = request.text
				? `document.body ? document.body.innerText.includes(${JSON.stringify(request.text)}) : false`
				: request.url
					? `location.href.includes(${JSON.stringify(request.url)})`
					: `document.readyState === "complete"`;
			for (;;) {
				const { result } = await send("Runtime.evaluate", { expression: check, returnByValue: true }).catch(() => ({ result: undefined }));
				if (result?.value === true) {
					const page = await afterStep(send, user);
					const found = request.text ? `"${request.text}" is on the page.` : request.url ? `The address is ${(await pageInfo(send)).url}.` : "The page has loaded.";
					return "snapshot" in page && page.snapshot ? { ...page, snapshot: `${found}\n${page.snapshot}` } : page;
				}
				if (Date.now() >= until) {
					const what = request.text ? `"${request.text}" did not show` : request.url ? `the address did not reach ${request.url}` : "the page did not finish loading";
					return { ...(await snapshot(send, user)), error: `Waited, but ${what}.` };
				}
				await sleep(250);
			}
		}
		case "point":
			return pointedAt(send, request.x, request.y);
		case "evaluate": {
			const masked = await send("Runtime.evaluate", { expression: "!!document.querySelector('[data-kb-masked]')", returnByValue: true });
			const filledHere = filledDocuments.get(user) !== undefined && filledDocuments.get(user) === (await documentId(send));
			if (masked.result?.value === true || filledHere)
				return { error: "A login was filled on this page, so scripts cannot run on it. Use the page's text and elements instead." };
			const evaluated = await send("Runtime.evaluate", {
				expression: request.script,
				returnByValue: true,
				awaitPromise: true,
				timeout: 10_000,
				userGesture: false,
			});
			if (evaluated.exceptionDetails)
				return { error: `The script failed: ${String(evaluated.exceptionDetails.exception?.description ?? evaluated.exceptionDetails.text ?? "error").slice(0, 500)}` };
			const value = JSON.stringify(evaluated.result?.value ?? null) ?? "null";
			return { ...(await pageInfo(send)), value: value.length > VALUE_TEXT ? `${value.slice(0, VALUE_TEXT)}…(cut)` : value };
		}
		case "screenshot": {
			let clip: { x: number; y: number; width: number; height: number; scale: number } | undefined;
			if (request.ref) {
				const backendNodeId = Number(request.ref);
				if (!Number.isInteger(backendNodeId) || (await staleRef(send, user, backendNodeId)))
					return { ...(await snapshot(send, user)), error: STALE_REF };
				await send("DOM.scrollIntoViewIfNeeded", { backendNodeId });
				const { model } = await send("DOM.getBoxModel", { backendNodeId });
				const quad = model.border as number[];
				const xs = [quad[0]!, quad[2]!, quad[4]!, quad[6]!];
				const ys = [quad[1]!, quad[3]!, quad[5]!, quad[7]!];
				const { result } = await send("Runtime.evaluate", { expression: "JSON.stringify([scrollX, scrollY])", returnByValue: true });
				const [scrollX, scrollY] = JSON.parse(result.value as string) as number[];
				clip = {
					x: Math.min(...xs) + scrollX!,
					y: Math.min(...ys) + scrollY!,
					width: Math.max(1, Math.max(...xs) - Math.min(...xs)),
					height: Math.max(1, Math.max(...ys) - Math.min(...ys)),
					scale: 1,
				};
			}
			const shot = await send("Page.captureScreenshot", { format: "png", ...(clip ? { clip } : {}) });
			return { ...(await pageInfo(send)), image: { data: shot.data as string, mimeType: "image/png" } };
		}
		case "upload": {
			const refused = request.paths.find((path) => !uploadable(user, path));
			if (refused) return { error: `${refused} cannot be uploaded: only files in your home folder, /home/shared or /tmp can.` };
			const backendNodeId = Number(request.ref);
			if (!Number.isInteger(backendNodeId) || (await staleRef(send, user, backendNodeId)))
				return { ...(await snapshot(send, user)), error: STALE_REF };
			try {
				await send("DOM.setFileInputFiles", { files: request.paths, backendNodeId });
			} catch {
				return { ...(await snapshot(send, user)), error: "That element is not a file field. Use the one marked as a button or file input for uploads." };
			}
			await sleep(300);
			return afterStep(send, user);
		}
		case "downloads":
			return { ...(await pageInfo(send)), downloads: downloadedFiles(user) };
		case "tabs":
		case "tab":
		case "record":
			return { error: "Tabs and videos are answered by the browser." };
		case "act":
		case "fill": {
			if (request.action === "act" && request.do === "scroll" && request.ref === "page") {
				const up = /up/i.test(request.text ?? "");
				await send("Runtime.evaluate", { expression: `window.scrollBy(0, ${up ? -1 : 1} * Math.round(innerHeight * 0.8))` });
				await sleep(200);
				return pageInfo(send);
			}
			if (request.action === "fill" && request.ref.startsWith("auth:")) {
				const auth = pendingAuths.get(user);
				if (!auth) return { error: "No site is asking for its own sign-in now." };
				if (request.ref === "auth:username") {
					auth.username = request.secret;
					return { url: auth.url, title: "" };
				}
				pendingAuths.delete(user);
				forgetPage(user);
				await auth.answer(auth.username ?? "", request.secret);
				await sleep(300);
				for (let i = 0; i < 60; i++) {
					if (await pageReady(send)) break;
					await sleep(150);
				}
				return snapshot(send, user);
			}
			const backendNodeId = Number(request.ref);
			if (!Number.isInteger(backendNodeId)) return { error: "Unknown ref; take a new browser_snapshot." };
			if (await staleRef(send, user, backendNodeId)) return { ...(await snapshot(send, user)), error: STALE_REF };
			if (request.action === "fill") {
				await send("DOM.focus", { backendNodeId });
				const { object } = await send("DOM.resolveNode", { backendNodeId });
				const cleared = await send("Runtime.callFunctionOn", {
					objectId: object.objectId,
					functionDeclaration:
						"function () { this.setAttribute('data-kb-masked', ''); this.style.webkitTextSecurity = 'disc'; this.value = ''; return this.type === 'password'; }",
					returnByValue: true,
				});
				if (cleared.result?.value === true) await typeKeys(send, request.secret);
				else await send("Input.insertText", { text: request.secret });
				filledDocuments.set(user, await documentId(send));
				return pageInfo(send);
			}
			return act(send, user, request, backendNodeId);
		}
	}
}

export const onSite = (domain: string, site: string) => {
	const host = domain.replace(/^\./, "").toLowerCase();
	return host === site || host.endsWith(`.${site}`) || (domain.startsWith(".") && site.endsWith(`.${host}`));
};

async function signOut(send: Send, site: string) {
	const { cookies } = (await send("Network.getAllCookies")) as { cookies: { name: string; domain: string; path: string }[] };
	const gone = cookies.filter((cookie) => onSite(cookie.domain, site));
	for (const cookie of gone) await send("Network.deleteCookies", { name: cookie.name, domain: cookie.domain, path: cookie.path });
	const origins = new Set([site, `www.${site}`, ...gone.map((cookie) => cookie.domain.replace(/^\./, ""))]);
	const kept: string[] = [];
	for (const host of origins)
		await send("Storage.clearDataForOrigin", { origin: `https://${host}`, storageTypes: "all" }).catch(() => kept.push(host));
	if (kept.length)
		return { error: `Removed ${gone.length} cookies, but the stored data of ${kept.join(", ")} could not be cleared. Try again.` };
	return { snapshot: `Signed out of ${site}: ${gone.length} cookies and the site's storage removed.` };
}

export async function typeKeys(send: Send, text: string): Promise<void> {
	for (const char of text) {
		await send("Input.dispatchKeyEvent", { type: "keyDown", key: char, text: char, unmodifiedText: char });
		await send("Input.dispatchKeyEvent", { type: "keyUp", key: char });
		await sleep(20 + Math.floor(Math.random() * 40));
	}
}

const same = (now: { role: string; name: string } | undefined, expected: { role: string; name: string }) =>
	now?.role === expected.role && now.name === expected.name;

async function act(send: Send, user: string, request: Extract<BrowserRequest, { action: "act" }>, backendNodeId: number) {
	let started = false;
	const downloadsBefore = new Set(downloadedFiles(user));
	try {
		if (request.do === "type" || request.do === "press") {
			await send("DOM.focus", { backendNodeId });
			started = true;
			let password = false;
			if (request.do === "type") {
				const { object } = await send("DOM.resolveNode", { backendNodeId });
				const field = await send("Runtime.callFunctionOn", {
					objectId: object.objectId,
					functionDeclaration: "function () { return this.type === 'password'; }",
					returnByValue: true,
				});
				password = field.result?.value === true;
				await send("Input.insertText", { text: request.text ?? "" });
			}
			else {
				if (request.expect && !same(await holdingFocus(send, backendNodeId), request.expect)) return { ...(await snapshot(send, user)), error: CHANGED_CONTROL };
				const name = request.text ?? "Enter";
				const key = KEYS[name] ?? { key: name, code: name, keyCode: 0, ...(name.length === 1 ? { text: name } : {}) };
				await send("Input.dispatchKeyEvent", { type: "keyDown", key: key.key, code: key.code, windowsVirtualKeyCode: key.keyCode, ...(key.text ? { text: key.text } : {}) });
				await send("Input.dispatchKeyEvent", { type: "keyUp", key: key.key, code: key.code, windowsVirtualKeyCode: key.keyCode });
			}
			await sleep(300);
			if (request.do === "type") return { ...(await pageInfo(send)), ...(password ? { typedPassword: true } : {}) };
			return withDownloads(await afterStep(send, user), user, downloadsBefore);
		}
		if (request.do === "scroll") {
			await send("DOM.scrollIntoViewIfNeeded", { backendNodeId });
			await sleep(200);
			return pageInfo(send);
		}
		if (request.do === "select") {
			const { object } = await send("DOM.resolveNode", { backendNodeId });
			started = true;
			await send("Runtime.callFunctionOn", {
				objectId: object.objectId,
				arguments: [{ value: request.text ?? "" }],
				functionDeclaration:
					"function (wanted) { const option = [...this.options].find((o) => o.value === wanted || o.label === wanted); if (option) { this.value = option.value; this.dispatchEvent(new Event('input', { bubbles: true })); this.dispatchEvent(new Event('change', { bubbles: true })); } }",
			});
			await sleep(300);
			return afterStep(send, user);
		}
		if (request.do === "check" || request.do === "uncheck") {
			const { object } = await send("DOM.resolveNode", { backendNodeId });
			const { result } = await send("Runtime.callFunctionOn", {
				objectId: object.objectId,
				functionDeclaration:
					"function () { return 'checked' in this ? this.checked : this.getAttribute('aria-checked') === 'true'; }",
				returnByValue: true,
			});
			if ((result.value === true) === (request.do === "check")) return { ...(await pageInfo(send)), snapshot: `It was already ${request.do}ed.` };
		}
		const { x, y } = await center(send, backendNodeId);
		await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
		const moved = async () => {
			if (!request.expect) return false;
			const { contextId } = await apart(send);
			return !same(await controlAt(send, contextId, x, y), request.expect);
		};
		if (request.do !== "hover" && (await moved())) return { ...(await snapshot(send, user)), error: CHANGED_CONTROL };
		if (request.do === "drag") {
			const target = Number(request.to);
			if (!Number.isInteger(target) || (await staleRef(send, user, target))) return { ...(await snapshot(send, user)), error: STALE_REF };
			const end = await center(send, target);
			started = true;
			await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
			for (let step = 1; step <= 10; step++)
				await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + ((end.x - x) * step) / 10, y: y + ((end.y - y) * step) / 10, button: "left", buttons: 1 });
			await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: end.x, y: end.y, button: "left", clickCount: 1 });
		} else if (request.do !== "hover") {
			const button = request.do === "right_click" ? "right" : "left";
			const times = request.do === "double_click" ? 2 : 1;
			started = true;
			for (let count = 1; count <= times; count++) {
				if (count > 1 && (await moved())) break;
				for (const type of ["mousePressed", "mouseReleased"] as const)
					await send("Input.dispatchMouseEvent", { type, x, y, button, clickCount: count });
			}
		}
		await sleep(300);
		const pointer = await onScreen(send, x, y);
		if (request.do === "hover") return { ...(await pageInfo(send)), pointer };
		return { ...(await withDownloads(await afterStep(send, user), user, downloadsBefore)), pointer };
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		return started
			? { error: `The ${request.do.replace("_", " ")} stopped partway (${reason}).`, uncertain: true }
			: { error: `The ${request.do.replace("_", " ")} could not start (${reason}).` };
	}
}

async function withDownloads<T extends object>(page: T, user: string, before: ReadonlySet<string>): Promise<T & { downloads?: string[] }> {
	const finished = await newDownloads(user, before);
	return finished.length ? { ...page, downloads: finished } : page;
}

export type PageDialog = { type: string; message: string };

export type On = <E extends keyof DevToolsEvents>(method: E, handler: (params: DevToolsEvents[E]) => void) => () => void;

export type DevToolsEvents = {
	"Page.javascriptDialogOpening": { type: string; message: string };
	"Page.javascriptDialogClosed": { result: boolean; userInput: string };
	"Page.screencastFrame": { data: string; sessionId: number };
	"Fetch.requestPaused": { requestId: string; request: { url: string; headers: Record<string, string> } };
	"Fetch.authRequired": {
		requestId: string;
		request: { url: string };
		authChallenge: { source?: "Server" | "Proxy"; origin: string; scheme: string; realm: string };
	};
};

export function dialogError(dialog: PageDialog): string {
	const words = dialog.message.replace(/\s+/g, " ").trim().slice(0, 500);
	const kind = dialog.type === "beforeunload" ? "a leave-this-page" : `a ${dialog.type}`;
	return `The page is showing ${kind} dialog${words ? `: "${words}"` : ""}. Nothing on the page works until it is answered: use browser_act with do "accept" (OK) or "dismiss" (Cancel)${dialog.type === "prompt" ? ", and text for the answer it asks for" : ""}.`;
}

const openDialogs = new Map<string, PageDialog>();

const RESPONSIVE_MS = 2_000;

export const NOT_ANSWERING =
	'The page is not answering, most likely because a dialog is open. Answer it with browser_act, do "accept" (OK) or "dismiss" (Cancel); or take a computer_screenshot to see it.';

export function watchDialogs(on: On, user: string): void {
	on("Page.javascriptDialogOpening", (params: { type?: string; message?: string }) =>
		openDialogs.set(user, { type: String(params.type ?? "alert"), message: String(params.message ?? "") }),
	);
	on("Page.javascriptDialogClosed", () => openDialogs.delete(user));
}

export const dialogOpen = (user: string) => openDialogs.has(user);
export const dialogOf = (user: string) => openDialogs.get(user);

export async function pageRequest(send: Send, on: On, user: string, request: BrowserRequest) {
	const auth = pendingAuths.get(user);
	if (auth && request.action !== "location" && !(request.action === "fill" && request.ref.startsWith("auth:")) && request.action !== "navigate")
		return { url: auth.url, title: "", error: authNeeded(auth) };
	let opened: (dialog: PageDialog) => void = () => {};
	const opening = new Promise<PageDialog>((resolve) => (opened = resolve));
	const leaving = request.action === "navigate";
	const offs = [
		on("Page.javascriptDialogOpening", (params: { type?: string; message?: string }) => {
			const dialog = { type: String(params.type ?? "alert"), message: String(params.message ?? "") };
			if (leaving && dialog.type === "beforeunload") {
				openDialogs.delete(user);
				void send("Page.handleJavaScriptDialog", { accept: true }).catch(() => undefined);
				return;
			}
			openDialogs.set(user, dialog);
			opened(dialog);
		}),
		on("Page.javascriptDialogClosed", () => openDialogs.delete(user)),
	];
	try {
		if (request.action === "dialog") {
			try {
				await send("Page.handleJavaScriptDialog", {
					accept: request.accept,
					...(request.text === undefined ? {} : { promptText: request.text }),
				});
			} catch {
				openDialogs.delete(user);
				return { ...(await pageInfo(send)), error: "No dialog is open on the page." };
			}
			openDialogs.delete(user);
			await sleep(300);
			return pageInfo(send);
		}
		const known = openDialogs.get(user);
		if (known) return { dialog: known, error: dialogError(known) };
		const answers = await Promise.race([
			send("Runtime.evaluate", { expression: "1", returnByValue: true }).then(() => true),
			sleep(RESPONSIVE_MS).then(() => false),
		]);
		if (!answers) return { error: NOT_ANSWERING };
		const done = pageAction(send, user, request);
		const outcome = await Promise.race([done.then((result) => ({ result })), opening.then((dialog) => ({ dialog }))]);
		if ("dialog" in outcome) {
			done.catch(() => undefined);
			return { dialog: outcome.dialog, error: dialogError(outcome.dialog) };
		}
		return outcome.result;
	} finally {
		for (const off of offs) off();
	}
}
