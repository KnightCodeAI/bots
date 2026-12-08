// A notice about this chat as a thin strip above the message box, not a pop-up: the connection dropping ("Couldn't
// reach the server"), or what just happened here (a pin, an approval that expired). It goes by itself after a moment,
// or with its close button; the connection's stays until the app is back. After dusk bot's composer notices
// (https://github.com/DuskBotAI/duskbot), used with its maintainer's permission.
import { useCallback, useEffect, useRef, useState } from "react";
import { CircleAlert, CircleCheck, Info, X } from "../icons/index.ts";
import type { ToastMessage } from "../primitives/Toast.tsx";
import { useStore } from "../state/store.ts";

/** How long a notice stays, and how long the connection may be gone before the strip says so. */
const NOTICE_MS = 5_000;
const OFFLINE_GRACE_MS = 1_500;

/** As a toast is given (its bot and mood are not shown in the strip). */
export type ChatNoticeMessage = ToastMessage;

/** The notice shown now, the way to show one, and whether the connection is gone. */
export function useChatNotice() {
	const store = useStore();
	const [notice, setNotice] = useState<ChatNoticeMessage & { at: number }>();
	const [offline, setOffline] = useState(false);
	const timer = useRef<number | undefined>(undefined);
	const notify = useCallback((message: ChatNoticeMessage) => {
		window.clearTimeout(timer.current);
		setNotice({ ...message, at: Date.now() });
		timer.current = window.setTimeout(() => setNotice(undefined), message.action ? NOTICE_MS * 2 : NOTICE_MS);
	}, []);
	useEffect(() => () => window.clearTimeout(timer.current), []);
	useEffect(() => {
		let grace: number | undefined;
		const down = store.socket.onDisconnect(() => {
			window.clearTimeout(grace);
			grace = window.setTimeout(() => setOffline(true), OFFLINE_GRACE_MS);
		});
		const up = store.socket.onReady(() => {
			window.clearTimeout(grace);
			setOffline(false);
		});
		return () => {
			window.clearTimeout(grace);
			down();
			up();
		};
	}, [store]);
	return { notice, offline, notify, dismiss: () => setNotice(undefined) };
}

export function ChatNotice({
	notice,
	offline,
	onDismiss,
}: {
	notice: ChatNoticeMessage | undefined;
	offline: boolean;
	onDismiss: () => void;
}) {
	const shown: ChatNoticeMessage | undefined = offline
		? { text: "Couldn't reach the server", detail: "Trying again. What you send goes once it's back.", tone: "warning" }
		: notice;
	if (!shown) return null;
	const tone = shown.tone ?? "info";
	return (
		<div
			className="kb-page-activity kb-page-activity--status kb-chat-notice"
			role={tone === "error" || tone === "warning" ? "alert" : "status"}
			data-ref="chat-notice"
			data-tone={tone}
		>
			<span className="kb-chat-notice__mark" aria-hidden>
				{tone === "success" ? (
					<CircleCheck size={16} />
				) : tone === "info" ? (
					<Info size={16} />
				) : (
					<CircleAlert size={16} />
				)}
			</span>
			<span className="kb-page-activity__text kb-chat-notice__text">
				<span className="kb-chat-notice__title">{shown.text}</span>
				{shown.detail && <span className="kb-chat-notice__detail">{shown.detail}</span>}
			</span>
			{shown.action && !offline && (
				<button type="button" className="kb-chat-notice__action" onClick={shown.action.onAction}>
					{shown.action.label}
				</button>
			)}
			{!offline && (
				<button type="button" className="kb-chat-notice__close" aria-label="Dismiss" onClick={onDismiss}>
					<X size={14} />
				</button>
			)}
		</div>
	);
}
