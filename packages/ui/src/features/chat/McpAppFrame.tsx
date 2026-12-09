import { useEffect, useRef, useState } from "react";
import { CircleAlert } from "../../primitives/icons/index.ts";
import { currentTheme } from "../../framework/theme.ts";
import { PANEL_MIN_HEIGHT, PanelBridge, parsePanelData } from "./panel-bridge.ts";

export interface McpAppFrameProps {
	title: string;
	tool: string;
	input?: string;
	result?: string;
	load: () => Promise<{ url: string }>;
	callTool: (name: string, args: Record<string, unknown>) => Promise<void>;
}

export function McpAppFrame({ title, tool, input, result, load, callTool }: McpAppFrameProps) {
	const frame = useRef<HTMLIFrameElement>(null);
	const [src, setSrc] = useState<string>();
	const [failed, setFailed] = useState<"blocked" | "error">();
	const [attempt, setAttempt] = useState(0);
	const [height, setHeight] = useState(PANEL_MIN_HEIGHT * 4);
	const live = useRef({ callTool, load });
	live.current = { callTool, load };
	useEffect(() => {
		let gone = false;
		loadWithRetry(() => live.current.load())
			.then(({ url }) => {
				if (gone) return;
				if (!isAllowed(url)) setFailed("blocked");
				else setSrc(url);
			})
			.catch(() => !gone && setFailed("error"));
		return () => {
			gone = true;
		};
	}, [attempt]);
	useEffect(() => {
		if (!src) return;
		const origin = new URL(src).origin;
		const bridge = new PanelBridge({
			post: (message) => frame.current?.contentWindow?.postMessage(message, origin),
			theme: currentTheme,
			input: parsePanelData(input),
			result: parsePanelData(result),
			fallbackText: "The result was too large to show here; the bot has it.",
			tool,
			onSize: setHeight,
			callTool: (name, args) => live.current.callTool(name, args),
			openLink: (url) => void window.open(url, "_blank", "noopener,noreferrer"),
		});
		const listener = (event: MessageEvent) => {
			if (event.source !== frame.current?.contentWindow || event.origin !== origin) return;
			void bridge.receive(event.data);
		};
		window.addEventListener("message", listener);
		return () => window.removeEventListener("message", listener);
	}, [src, input, result, tool]);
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
				<button
					type="button"
					className="kb-panel-retry"
					onClick={() => {
						setFailed(undefined);
						setAttempt((n) => n + 1);
					}}
				>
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

export async function loadWithRetry<T>(
	load: () => Promise<T>,
	delaysMs: readonly number[] = [1_000, 3_000, 9_000],
): Promise<T> {
	for (const delay of delaysMs) {
		try {
			return await load();
		} catch {
			await new Promise((resolve) => setTimeout(resolve, delay));
		}
	}
	return load();
}

export const PANEL_SANDBOX = "allow-scripts allow-forms allow-same-origin";

export function isAllowed(url: string): boolean {
	try {
		const parsed = new URL(url);
		return parsed.protocol === "https:" && parsed.origin !== globalThis.location?.origin;
	} catch {
		return false;
	}
}
