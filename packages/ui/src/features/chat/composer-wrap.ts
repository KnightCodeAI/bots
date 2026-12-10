// When a draft no longer fits beside the bar's buttons, the field takes the bar's whole width and the buttons drop to a
// row of their own below it; the field slides to its new place rather than jumping.
import { type RefObject, useState } from "react";
import { useFlip, useLayoutMeasure } from "../../framework/hooks.ts";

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
	useLayoutMeasure(
		field,
		(input) => {
			if (stacked || typeof ResizeObserver === "undefined") return;
			const measure = () => {
				// An empty field's height is its placeholder's, which may wrap; that is not a draft.
				if (!input.value) return setWrapAt(null);
				const style = getComputedStyle(input);
				const line = parseFloat(style.lineHeight) || 20;
				const content =
					input.scrollHeight - (parseFloat(style.paddingTop) || 0) - (parseFloat(style.paddingBottom) || 0);
				if (content > line * 1.5) setWrapAt(input.value.length);
			};
			measure();
			const observer = new ResizeObserver(measure);
			observer.observe(input);
			return () => observer.disconnect();
		},
		[stacked, text],
	);
	return stacked;
}

/** Slides the field from where it was to where it is whenever `key` changes, on the composer's spring. */
export function useSlideOnChange(target: () => HTMLElement | null | undefined, key: unknown): void {
	useFlip(target, key, {
		duration: 300,
		easing: (moved) => getComputedStyle(moved).getPropertyValue("--kb-composer-spring").trim() || "ease-out",
	});
}
