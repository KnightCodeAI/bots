import { ApiError } from "@heygofer/protocol";
import { useRef } from "react";
import type { Unsent } from "../client/socket.ts";
import { useSignedOut } from "../client/store.ts";
import { pageWindow, useEventListener } from "../framework/hooks.ts";
import { type ToastMessage, useToast } from "../primitives/Toast.tsx";

const REPEAT_MS = 5_000;

const SIGNED_OUT = {
	message:
		"What you sent may not have arrived. Copy it before you sign in, and send it again if the chat does not have it.",
	stop: "Your Stop did not go through. Press it again once you have signed in.",
	nothing: "Sign in again to go on.",
};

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
	const saySignedOut = (unsent?: Unsent) =>
		say({
			text: "You are signed out",
			detail: SIGNED_OUT[unsent ?? "nothing"],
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
