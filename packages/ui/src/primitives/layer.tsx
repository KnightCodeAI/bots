import { createContext, useContext, useLayoutEffect, useState } from "react";

const LayerContext = createContext<HTMLElement | undefined>(undefined);

export const LayerProvider = LayerContext.Provider;

export function useLayer(): HTMLElement | undefined {
	return useContext(LayerContext);
}

export function useTopLayer(open: boolean): HTMLDivElement | undefined {
	const [host, setHost] = useState<HTMLDivElement>();
	useLayoutEffect(() => {
		const element = document.createElement("div");
		element.className = "kb-layer";
		element.setAttribute("popover", "manual");
		document.body.append(element);
		setHost(element);
		return () => element.remove();
	}, []);
	useLayoutEffect(() => {
		if (!host?.showPopover) return;
		const shown = host.matches(":popover-open");
		if (open && !shown) host.showPopover();
		if (!open && shown) {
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
