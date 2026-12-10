// A bot's screen behind a short-lived capability. Keep startup visible until its page says the screen is up
// (`computer-screen-ready`, once noVNC connects: the document loads seconds earlier), and put retry controls outside
import { type ReactNode, useRef, useState } from "react";
import { pageWindow, useEventListener, usePostMessage } from "../../framework/hooks.ts";

export interface ScreenFailure {
	message: string;
	reason?: string;
}

export interface ScreenState {
	loading: boolean;
	failure?: ScreenFailure;
	retry: () => void;
}

export interface ScreenLoad {
	loading: boolean;
	failure?: ScreenFailure;
	readyUrl?: string;
	ready: (url: string) => void;
	fail: (url: string, failure: ScreenFailure) => void;
	reset: () => void;
}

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
	capabilityUrl?: string;
	mode: "view" | "control";
	status?: ReactNode;
	error?: string;
	onRetry?: () => void;
	overlay?: (state: ScreenState) => ReactNode;
	load?: ScreenLoad;
	children?: ReactNode;
	title?: string;
	className?: string;
}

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
		if (!capabilityUrl || event.origin !== origin || event.source !== frame.current?.contentWindow) return;
		const data = event.data;
		if (!data || typeof data !== "object" || !("kind" in data)) return;
		if (data.kind === "computer-screen-ready") return load.ready(capabilityUrl);
		if (data.kind !== "computer-screen-error" || !("message" in data) || typeof data.message !== "string") return;
		const reason = "reason" in data && typeof data.reason === "string" ? data.reason : undefined;
		load.fail(capabilityUrl, { message: data.message, ...(reason ? { reason } : {}) });
	});
	usePostMessage(frame, capabilityUrl && load.readyUrl === capabilityUrl ? origin : null, {
		kind: "computer-screen-input",
		on: mode === "control",
	});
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
