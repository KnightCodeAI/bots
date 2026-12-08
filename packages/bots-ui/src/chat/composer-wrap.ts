// Adapted from dusk bot (https://github.com/DuskBotAI/duskbot), src/components/composer-wrap.ts, used with its
// maintainer's permission (see THIRD-PARTY-NOTICES.md).
//
// When a draft no longer fits beside the bar's buttons, the field takes the bar's whole width and the buttons drop to a
// row of their own below it; the field slides to its new place rather than jumping.
import { type RefObject, useLayoutEffect, useRef, useState } from "react";

/**
 * Whether the draft has outgrown one row: it has a line break, or it wrapped. It stays stacked until the field is
 * emptied, so the buttons do not hop back up when a few letters are deleted.
 */
export function useStackedField(field: RefObject<HTMLTextAreaElement | null>, text: string): boolean {
	const [wrapAt, setWrapAt] = useState<number | null>(null);
	const [held, setHeld] = useState(false);
	const stacked = text.includes("\n") || (wrapAt !== null && text.length >= wrapAt) || (held && text.length > 0);
	if (stacked !== held) setHeld(stacked);
	// A resized window or an opened panel can wrap the one-row field too, so its size is watched, not just the text.
	useLayoutEffect(() => {
		const input = field.current;
		if (stacked || !input || typeof ResizeObserver === "undefined") return;
		const measure = () => {
			// An empty field's height is its placeholder's, which may wrap; that is not a draft.
			if (!input.value) return setWrapAt(null);
			const style = getComputedStyle(input);
			const line = parseFloat(style.lineHeight) || 20;
			const content = input.scrollHeight - (parseFloat(style.paddingTop) || 0) - (parseFloat(style.paddingBottom) || 0);
			if (content > line * 1.5) setWrapAt(input.value.length);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(input);
		return () => observer.disconnect();
	}, [field, stacked, text]);
	return stacked;
}

const movesLess = () =>
	typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

/**
 * Slides an element from where it was to where it is whenever `key` changes. Its box is read only when `key` changes:
 * once while rendering, before React moves anything, and once after.
 */
export function useSlideOnChange(target: () => HTMLElement | null | undefined, key: unknown): void {
	const lastKey = useRef(key);
	const before = useRef<DOMRect | null>(null);
	const element = useRef(target);
	element.current = target;
	if (lastKey.current !== key) {
		lastKey.current = key;
		before.current =
			typeof document !== "undefined" && !movesLess() ? (target()?.getBoundingClientRect() ?? null) : null;
	}
	useLayoutEffect(() => {
		const from = before.current;
		before.current = null;
		const moved = element.current();
		if (!from || !moved || typeof moved.animate !== "function") return;
		const rect = moved.getBoundingClientRect();
		const dx = from.left - rect.left;
		const dy = from.top - rect.top;
		if (!dx && !dy) return;
		const easing = getComputedStyle(moved).getPropertyValue("--kb-composer-spring").trim() || "ease-out";
		moved.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 300, easing });
	}, [key]);
}
