// An interactive panel from an MCP server (MCP Apps). It loads from the sandbox origin the server hands out, never from
// the app's own origin, and its tool calls go to the API, which applies the same approval policy as the model's own.
import { useRef, useState } from "react";
import { CircleAlert } from "../../primitives/icons/index.ts";
import { currentTheme } from "../../framework/theme.ts";
import { PANEL_MIN_HEIGHT, PanelBridge, parsePanelData } from "./panel-bridge.ts";
import { useEventListener, useLatest, usePromise, pageWindow } from "../../framework/hooks.ts";
import { delay } from "../../framework/time.ts";

export interface McpAppFrameProps {
	title: string;
	tool: string;
	/** The call's arguments and the server's whole result, as JSON text (either may be missing). */
	input?: string;
	result?: string;
	/** A fresh short-lived address for the panel. */
	load: () => Promise<{ url: string }>;
	/** A `tools/call` from the panel, for the owner's approval; rejects with a reason the panel is told. */
	callTool: (name: string, args: Record<string, unknown>) => Promise<void>;
}

/** The panel, or a plain line when it cannot be shown. */
export function McpAppFrame({ title, tool, input, result, load, callTool }: McpAppFrameProps) {
	const frame = useRef<HTMLIFrameElement>(null);
	const [height, setHeight] = useState(PANEL_MIN_HEIGHT * 4);
	const live = useLatest({ callTool, load });
	const panel = usePromise(() => loadWithRetry(() => live.current.load()), [live]);
	// "blocked": its address is not on the sandbox origin, so it never can show; "error": loading failed, it may next time.
	const url = panel.data?.url;
	const failed = panel.error !== undefined ? "error" : url !== undefined && !isAllowed(url) ? "blocked" : undefined;
	const src = panel.loading || failed ? undefined : url;
	const origin = src ? new URL(src).origin : null;
	// One bridge per panel and what it was given, made when the panel first speaks; a new input or result makes another.
	const bridge = useRef<{ key: string; bridge: PanelBridge }>(undefined);
	useEventListener<MessageEvent>(origin ? pageWindow : null, "message", (event) => {
		// Only this panel's window, from the sandbox origin, is listened to.
		if (!origin || event.source !== frame.current?.contentWindow || event.origin !== origin) return;
		const key = JSON.stringify([origin, input, result, tool]);
		if (bridge.current?.key !== key)
			bridge.current = {
				key,
				bridge: new PanelBridge({
					post: (message) => frame.current?.contentWindow?.postMessage(message, origin),
					theme: currentTheme,
					input: parsePanelData(input),
					result: parsePanelData(result),
					fallbackText: "The result was too large to show here; the bot has it.",
					tool,
					onSize: setHeight,
					callTool: (name, args) => live.current.callTool(name, args),
					openLink: (url) => void window.open(url, "_blank", "noopener,noreferrer"),
				}),
			};
		void bridge.current.bridge.receive(event.data);
	});
	if (failed === "blocked")
		return (
			<div className="kb-panel-blocked kb-panel-blocked--notice" role="note">
				<CircleAlert size={14} aria-hidden />
				<span>
					<strong>Panel unavailable.</strong> It cannot open in this app. Ask the bot to describe the result instead.
				</span>
			</div>
		);
	if (failed === "error")
		return (
			<div className="kb-panel-blocked kb-panel-blocked--retry" role="alert">
				<span>The panel did not load.</span>
				<button type="button" className="kb-panel-retry" onClick={panel.retry}>
					Try again
				</button>
			</div>
		);
	if (!src)
		return (
			<div className="kb-app-frame kb-app-frame--loading" style={{ height }} aria-busy="true">
				<span className="kb-shimmer" role="status">
					Loading panel…
				</span>
			</div>
		);
	return (
		<iframe
			ref={frame}
			className="kb-app-frame"
			style={{ height }}
			src={src}
			title={title}
			sandbox={PANEL_SANDBOX}
			referrerPolicy="no-referrer"
			allow=""
		/>
	);
}

/** A short-lived address can fail while the server restarts or the network drops; try again before giving up. */
export async function loadWithRetry<T>(
	load: () => Promise<T>,
	delaysMs: readonly number[] = [1_000, 3_000, 9_000],
): Promise<T> {
	for (const wait of delaysMs) {
		try {
			return await load();
		} catch {
			await delay(wait);
		}
	}
	return load();
}

/**
 * The panel frame's sandbox. allow-same-origin keeps the panel on its own origin (otherwise it is "null" and the
 * origin check above could never pass); that is safe only because `isAllowed` refuses the app's own origin.
 */
export const PANEL_SANDBOX = "allow-scripts allow-forms allow-same-origin";

/** True for an https address on another origin than the app's own. */
export function isAllowed(url: string): boolean {
	try {
		const parsed = new URL(url);
		return parsed.protocol === "https:" && parsed.origin !== globalThis.location?.origin;
	} catch {
		return false;
	}
}
