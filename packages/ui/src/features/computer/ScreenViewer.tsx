// A bot's screen behind a short-lived capability. Keep startup visible until its page says the screen is up
// (`computer-screen-ready`, once noVNC connects: the document loads seconds earlier), and put retry controls outside
import { type ReactNode, useEffect, useRef, useState } from "react";

export interface ScreenFailure {
	message: string;
	reason?: string;
}

export interface ScreenState {
	loading: boolean;
	failure?: ScreenFailure;
	retry: () => void;
}

export interface ScreenViewerProps {
	capabilityUrl?: string;
	mode: "view" | "control";
	status?: ReactNode;
	error?: string;
	onRetry?: () => void;
	overlay?: (state: ScreenState) => ReactNode;
	onState?: (state: Omit<ScreenState, "retry">) => void;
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
	onState,
	children,
	title = "Screen",
	className,
}: ScreenViewerProps) {
	const frame = useRef<HTMLIFrameElement>(null);
	const [readyUrl, setReadyUrl] = useState<string>();
	const [failed, setFailed] = useState<ScreenFailure & { url: string }>();
	const failure: ScreenFailure | undefined = error
		? { message: error }
		: failed?.url === capabilityUrl && failed
			? { message: failed.message, ...(failed.reason ? { reason: failed.reason } : {}) }
			: undefined;
	const loading = !failure && (!capabilityUrl || readyUrl !== capabilityUrl);
	const report = useRef(onState);
	report.current = onState;
	useEffect(
		() => report.current?.({ loading, ...(failure ? { failure } : {}) }),
		[loading, failure?.message, failure?.reason],
	);
	useEffect(() => {
		if (!capabilityUrl) return;
		const origin = new URL(capabilityUrl, location.href).origin;
		const receive = (event: MessageEvent<unknown>) => {
			if (event.origin !== origin || event.source !== frame.current?.contentWindow) return;
			const data = event.data;
			if (!data || typeof data !== "object" || !("kind" in data)) return;
			if (data.kind === "computer-screen-ready") return setReadyUrl(capabilityUrl);
			if (data.kind !== "computer-screen-error" || !("message" in data) || typeof data.message !== "string") return;
			const reason = "reason" in data && typeof data.reason === "string" ? data.reason : undefined;
			setFailed({ url: capabilityUrl, message: data.message, ...(reason ? { reason } : {}) });
		};
		window.addEventListener("message", receive);
		return () => window.removeEventListener("message", receive);
	}, [capabilityUrl]);
	useEffect(() => {
		if (!capabilityUrl || readyUrl !== capabilityUrl) return;
		const origin = new URL(capabilityUrl, location.href).origin;
		frame.current?.contentWindow?.postMessage({ kind: "computer-screen-input", on: mode === "control" }, origin);
	}, [capabilityUrl, readyUrl, mode]);
	const retry = () => {
		setFailed(undefined);
		setReadyUrl(undefined);
		if (onRetry) onRetry();
		else if (frame.current && capabilityUrl) frame.current.src = capabilityUrl;
	};
	return (
		<div className={className ?? "kb-screen"} data-mode={mode} data-ref="screen-viewer" aria-busy={loading}>
			{capabilityUrl && (
				<iframe
					key={capabilityUrl}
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
