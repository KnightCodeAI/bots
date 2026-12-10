import { type RefObject, useState } from "react";
import { useFlip, useLayoutMeasure } from "../../framework/hooks.ts";

export function useStackedField(field: RefObject<HTMLTextAreaElement | null>, text: string): boolean {
	const [wrapAt, setWrapAt] = useState<number | null>(null);
	const [held, setHeld] = useState(false);
	const stacked = text.includes("\n") || (wrapAt !== null && text.length >= wrapAt) || (held && text.length > 0);
	if (stacked !== held) setHeld(stacked);
	useLayoutMeasure(
		field,
		(input) => {
			if (stacked || typeof ResizeObserver === "undefined") return;
			const measure = () => {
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

export function useSlideOnChange(target: () => HTMLElement | null | undefined, key: unknown): void {
	useFlip(target, key, {
		duration: 300,
		easing: (moved) => getComputedStyle(moved).getPropertyValue("--kb-composer-spring").trim() || "ease-out",
	});
}
