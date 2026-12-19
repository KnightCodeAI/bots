import { ApiError } from "@heygofer/protocol";
import { useRef } from "react";
import { useSignedOut, useSocketErrors, useStore } from "../client/store.ts";
import { pageWindow, useEventListener } from "../framework/hooks.ts";
import { type ToastMessage, useToast } from "../primitives/Toast.tsx";

const REPEAT_MS = 5_000;

const MESSAGE_WAITS =
	"What you sent may not have arrived. Copy it before you sign in, and send it again if the chat does not have it.";
const PUT_BACK = "What you were sending is back in the box. Copy it before you sign in.";
const STOP_LOST = "Your Stop did not go through. Press it again once you have signed in.";

export function useUnhandledRefusals(): void {
	const store = useStore();
	const toast = useToast();
	const last = useRef({ text: "", at: 0 });
	const say = (message: ToastMessage) => {
		const text = `${message.text} ${message.detail}`;
		const now = performance.now();
		if (last.current.text === text && now - last.current.at < REPEAT_MS) return;
		last.current = { text, at: now };
		toast(message);
	};
	const saySignedOut = () => {
		const { message, stop } = store.socket.unsent;
		const detail = [message && MESSAGE_WAITS, store.draftPutBack && PUT_BACK, stop && STOP_LOST]
			.filter(Boolean)
			.join(" ");
		say({
			text: "You are signed out",
			detail: detail || "Sign in again to go on.",
			tone: "warning",
			action: { label: "Sign in", onAction: () => location.reload() },
		});
	};
	useSignedOut(saySignedOut);
	useSocketErrors((code) => {
		if (code === "failed") say({ text: "That did not work", detail: "Try again.", tone: "error" });
	});
	useEventListener<PromiseRejectionEvent>(pageWindow, "unhandledrejection", ({ reason }) => {
		if (!(reason instanceof ApiError)) return;
		if (reason.status === 401 || store.socket.signedOut) saySignedOut();
		else say({ text: "That did not work", detail: reason.message, tone: "error" });
	});
}
