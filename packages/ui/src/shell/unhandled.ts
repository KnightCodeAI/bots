import { ApiError } from "@heygofer/protocol";
import { useRef } from "react";
import { useSignedOut } from "../client/store.ts";
import { pageWindow, useEventListener } from "../framework/hooks.ts";
import { type ToastMessage, useToast } from "../primitives/Toast.tsx";

const REPEAT_MS = 5_000;

export function useUnhandledRefusals(): void {
	const toast = useToast();
	const last = useRef({ text: "", at: 0 });
	const say = (message: ToastMessage) => {
		const text = `${message.text} ${message.detail}`;
		const now = performance.now();
		if (last.current.text === text && now - last.current.at < REPEAT_MS) return;
		last.current = { text, at: now };
		toast(message);
	};
	const saySignedOut = (unsent = false) =>
		say({
			text: "You are signed out",
			detail: unsent
				? "Your last message may not have been sent. Look for it once you have signed in."
				: "Sign in again to go on.",
			tone: "warning",
			action: { label: "Sign in", onAction: () => location.reload() },
		});
	useSignedOut(saySignedOut);
	useEventListener<PromiseRejectionEvent>(pageWindow, "unhandledrejection", ({ reason }) => {
		if (!(reason instanceof ApiError)) return;
		if (reason.status === 401) saySignedOut();
		else say({ text: "That did not work", detail: reason.message, tone: "error" });
	});
}
