// What the app keeps on the page while it runs: hover marks for scrollbars, how the person is using it (pointer or
// keyboard), the theme, and the installed app's badge.
import { useEffect } from "react";
import { applyThemePreference } from "./theme.ts";

// Chromium no longer restyles a scrollbar on its box's :hover, but does on an attribute change: the boxes under the
// pointer carry data-scroll-hover, and primitives.css shows their thumbs (the measured hover-only scrollbar).

/** Marks the scrollable boxes under the pointer until it leaves them; returns the cleanup. */
export function trackScrollHover(doc: Document = document): () => void {
	let marked: Element[] = [];
	const mark = (target: EventTarget | null) => {
		const next: Element[] = [];
		for (let el = target instanceof Element ? target : null; el; el = el.parentElement)
			if (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth) next.push(el);
		for (const el of marked) if (!next.includes(el)) el.removeAttribute("data-scroll-hover");
		for (const el of next) el.setAttribute("data-scroll-hover", "");
		marked = next;
	};
	const over = (event: PointerEvent) => mark(event.target);
	// Leaving the window: nothing is under the pointer.
	const out = (event: PointerEvent) => event.relatedTarget === null && mark(null);
	doc.addEventListener("pointerover", over);
	doc.addEventListener("pointerout", out);
	return () => {
		doc.removeEventListener("pointerover", over);
		doc.removeEventListener("pointerout", out);
		mark(null);
	};
}

/** Marks the scrollable boxes under the pointer while mounted (see trackScrollHover). */
export function useScrollHover(): void {
	useEffect(() => trackScrollHover(), []);
}

/** Keeps `data-kb-input` on the root as "pointer" or "keyboard", by the last input. Programmatic focus restoration can
 * match :focus-visible after a mouse click, especially on a fresh page; tracking input on the document lets chat
 * controls and portalled menus share one fallback-ring policy. */
export function useInputModality(): void {
	useEffect(() => {
		const root = document.documentElement;
		const pointer = () => {
			root.dataset.kbInput = "pointer";
		};
		const keyboard = (event: KeyboardEvent) => {
			if (!event.metaKey && !event.altKey && !event.ctrlKey) root.dataset.kbInput = "keyboard";
		};
		document.addEventListener("pointerdown", pointer, true);
		document.addEventListener("keydown", keyboard, true);
		return () => {
			document.removeEventListener("pointerdown", pointer, true);
			document.removeEventListener("keydown", keyboard, true);
			delete root.dataset.kbInput;
		};
	}, []);
}

/** Applies the saved theme to the page when `owned` (the web app; the desktop app sets it itself). */
export function useThemeOnPage(owned: boolean): void {
	useEffect(() => {
		if (owned) applyThemePreference();
	}, [owned]);
}

/** Shows `count` on the installed app's icon, or clears it at zero; nothing where badges are unsupported. */
export function useAppBadge(count: number): void {
	useEffect(() => {
		const badge = navigator as Navigator & {
			setAppBadge?: (count?: number) => Promise<void>;
			clearAppBadge?: () => Promise<void>;
		};
		void (count > 0 ? badge.setAppBadge?.(count) : badge.clearAppBadge?.())?.catch(() => undefined);
	}, [count]);
}
