// A bot's screen behind a short-lived capability. Keep startup visible until its page says the screen is up
// (`computer-screen-ready`, once noVNC connects: the document loads seconds earlier), and put retry controls outside
// the iframe so view-only screens never need pointer or keyboard input.
import { type ReactNode, useRef, useState } from "react";
import { pageWindow, useEventListener, usePostMessage } from "../../framework/hooks.ts";

/** Why the screen could not be shown: the screen page's reason when it gave one. */
export interface ScreenFailure {
	message: string;
	reason?: string;
}

/** What an `overlay` draws from: the screen is loading (no capability yet, or not connected yet), or it failed. */
export interface ScreenState {
	loading: boolean;
	failure?: ScreenFailure;
	retry: () => void;
}

/** Where a screen is in connecting: what its frame reported for the current capability. */
export interface ScreenLoad {
	loading: boolean;
	failure?: ScreenFailure;
	/** The capability whose screen said it is up. */
	readyUrl?: string;
	ready: (url: string) => void;
	fail: (url: string, failure: ScreenFailure) => void;
	/** Forgets what the frame said, for a retry. */
	reset: () => void;
}

/** A screen's connecting state for `capabilityUrl`. A view that needs it too (the Computer tab's stage) calls this and
 * hands it to the viewer as `load`. */
export function useScreenLoad(capabilityUrl: string | undefined, error: string | undefined): ScreenLoad {
	const [readyUrl, setReadyUrl] = useState<string>();
	const [failed, setFailed] = useState<ScreenFailure & { url: string }>();
	const failure: ScreenFailure | undefined = error
		? { message: error }
		: failed?.url === capabilityUrl && failed
			? { message: failed.message, ...(failed.reason ? { reason: failed.reason } : {}) }
			: undefined;
	return {
		loading: !failure && (!capabilityUrl || readyUrl !== capabilityUrl),
		...(failure ? { failure } : {}),
		...(readyUrl ? { readyUrl } : {}),
		ready: setReadyUrl,
		fail: (url, failure) => setFailed({ url, ...failure }),
		reset: () => {
			setFailed(undefined);
			setReadyUrl(undefined);
		},
	};
}

export interface ScreenViewerProps {
	/** The capability URL from the API; view and control are separate capabilities. */
	capabilityUrl?: string;
	mode: "view" | "control";
	/** Shown in the frame while there is no screen or its document is loading. */
	status?: ReactNode;
	/** A capability request failure; iframe failures arrive from the verified screen window. */
	error?: string;
	/** Requests a fresh capability after a failed connection. */
	onRetry?: () => void;
	/** Replaces the built-in status and error block (the Computer tab draws the reference's states itself). */
	overlay?: (state: ScreenState) => ReactNode;
	/** Its connecting state, when the caller reads it too (from useScreenLoad with the same URL and error). */
	load?: ScreenLoad;
	/** Controls laid over the frame. */
	children?: ReactNode;
	title?: string;
	className?: string;
}

/** The screen in its frame. Control mode lets keyboard and pointer reach the computer; view mode does not. */
export function ScreenViewer({
	capabilityUrl,
	mode,
	status,
	error,
	onRetry,
	overlay,
	load: given,
	children,
	title = "Screen",
	className,
}: ScreenViewerProps) {
	const frame = useRef<HTMLIFrameElement>(null);
	const own = useScreenLoad(capabilityUrl, error);
	const load = given ?? own;
	const { loading, failure } = load;
	const origin = capabilityUrl ? new URL(capabilityUrl, pageWindow?.location.href ?? "http://localhost").origin : null;
	useEventListener<MessageEvent<unknown>>(origin ? pageWindow : null, "message", (event) => {
		// The iframe is a wire boundary: no other window or origin can replace the preview with an error.
		if (!capabilityUrl || event.origin !== origin || event.source !== frame.current?.contentWindow) return;
		const data = event.data;
		if (!data || typeof data !== "object" || !("kind" in data)) return;
		if (data.kind === "computer-screen-ready") return load.ready(capabilityUrl);
		if (data.kind !== "computer-screen-error" || !("message" in data) || typeof data.message !== "string") return;
		const reason = "reason" in data && typeof data.reason === "string" ? data.reason : undefined;
		load.fail(capabilityUrl, { message: data.message, ...(reason ? { reason } : {}) });
	});
	// Control turns the connected screen's input on and off in place (the page flips noVNC's view-only flag; the
	// Worker drops input unless the user holds control), so it never reconnects.
	usePostMessage(frame, capabilityUrl && load.readyUrl === capabilityUrl ? origin : null, {
		kind: "computer-screen-input",
		on: mode === "control",
	});
	// Without a fresh capability to ask for, a retry loads the same one again in a new frame.
	const [reloads, setReloads] = useState(0);
	const retry = () => {
		load.reset();
		if (onRetry) onRetry();
		else setReloads((count) => count + 1);
	};
	return (
		<div className={className ?? "kb-screen"} data-mode={mode} data-ref="screen-viewer" aria-busy={loading}>
			{capabilityUrl && (
				<iframe
					key={`${capabilityUrl}#${reloads}`}
					ref={frame}
					className="kb-screen__frame"
					src={capabilityUrl}
					title={title}
					// Its capability, not the app session cookie, authorizes this document and its WebSocket.
					sandbox="allow-scripts allow-same-origin allow-pointer-lock"
					allow="clipboard-write"
					referrerPolicy="no-referrer"
					tabIndex={mode === "control" ? 0 : -1}
					style={{
						pointerEvents: mode === "control" ? "auto" : "none",
						visibility: loading || failure ? "hidden" : "visible",
					}}
				/>
			)}
			{overlay
				? overlay({ loading, retry, ...(failure ? { failure } : {}) })
				: (loading || failure) && (
						<div className="kb-screen__status">
							{failure ? (
								<>
									<span className="kb-screen__label" role="alert">
										{failure.message}
									</span>
									<button type="button" className="kb-button" onClick={retry}>
										Try again
									</button>
								</>
							) : (
								status
							)}
						</div>
					)}
			{children}
		</div>
	);
}
