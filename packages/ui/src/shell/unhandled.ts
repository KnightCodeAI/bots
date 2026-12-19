import { ApiError } from "@heygofer/protocol";
import { useRef } from "react";
import { pageWindow, useEventListener } from "../framework/hooks.ts";
import { useToast } from "../primitives/Toast.tsx";

const REPEAT_MS = 5_000;

export function useUnhandledRefusals(): void {
	const toast = useToast();
	const last = useRef({ message: "", at: 0 });
	useEventListener<PromiseRejectionEvent>(pageWindow, "unhandledrejection", ({ reason }) => {
		if (!(reason instanceof ApiError)) return;
		const { message, at } = last.current;
		const now = Date.now();
		if (message === reason.message && now - at < REPEAT_MS) return;
		last.current = { message: reason.message, at: now };
		toast({ text: "That did not work", detail: reason.message, tone: "error" });
	});
}
