// Modal surfaces live in the browser's top layer (a manual popover), above everything else on the page, as on the
// measured app. Menus, selects, popovers and tooltips opened inside one portal into that same layer, so they stay
// above it; elsewhere they portal to the body.
import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";

const LayerContext = createContext<HTMLElement | undefined>(undefined);

/** Provides the layer floating content inside it should portal into. */
export const LayerProvider = LayerContext.Provider;

/** The current layer, or undefined for the body. */
export function useLayer(): HTMLElement | undefined {
	return useContext(LayerContext);
}

/** A manual popover element with `className`, appended to the body while mounted. Undefined until it is in the body,
 * so content mounts once, inside it. `setup` runs once on the new element and may return a cleanup. */
export function usePopoverHost(
	className: string,
	setup?: (element: HTMLDivElement) => void | (() => void),
): HTMLDivElement | undefined {
	const [host, setHost] = useState<HTMLDivElement>();
	const first = useRef(setup);
	useLayoutEffect(() => {
		const element = document.createElement("div");
		element.className = className;
		element.setAttribute("popover", "manual");
		document.body.append(element);
		// oxlint-disable-next-line react/set-state-in-effect -- the element is handed out only once it is in the body, so content never lays out detached
		setHost(element);
		const cleanup = first.current?.(element);
		return () => {
			cleanup?.();
			element.remove();
		};
	}, [className]);
	return host;
}

/** A top-layer host that is shown while `open`. Undefined until it exists, so content mounts once, inside it. */
export function useTopLayer(open: boolean): HTMLDivElement | undefined {
	const host = usePopoverHost("kb-layer");
	useLayoutEffect(() => {
		if (!host?.showPopover) return;
		const shown = host.matches(":popover-open");
		if (open && !shown) host.showPopover();
		if (!open && shown) {
			// Let a closing animation inside (a dialog fading out) finish before the layer disappears.
			// Only the closing elements' own animations count; a spinner inside would never finish.
			const exits = host
				.getAnimations({ subtree: true })
				.filter((animation) => {
					const target = (animation.effect as KeyframeEffect | null)?.target;
					return (
						target?.getAttribute("data-state") === "closed" && animation.effect?.getTiming().iterations !== Infinity
					);
				})
				.map((animation) => animation.finished);
			if (exits.length === 0) host.hidePopover();
			else {
				// Hide once the exits end, unless the dialog opened again meanwhile. The two frames let Radix receive
				// animationend and unmount the content first: hiding the layer sooner cancels the animation, the event never
				// comes, and the dialog's page-wide pointer lock stays on.
				let reopened = false;
				void Promise.allSettled(exits).then(() =>
					requestAnimationFrame(() =>
						requestAnimationFrame(() => {
							if (!reopened && host.matches(":popover-open")) host.hidePopover();
						}),
					),
				);
				return () => {
					reopened = true;
				};
			}
		}
	}, [open, host]);
	return host;
}
