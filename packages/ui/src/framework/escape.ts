import { useEffect } from "react";
import { pageWindow, useLatest } from "./hooks.ts";

type EscapeLayer = { close(event: KeyboardEvent): boolean };

const layers: EscapeLayer[] = [];

export function closeTopEscapeLayer(event: KeyboardEvent): boolean {
	const top = layers.at(-1);
	if (!top?.close(event)) return false;
	event.preventDefault();
	return true;
}

function onKeyDown(event: KeyboardEvent) {
	if (event.key === "Escape" && !event.defaultPrevented) closeTopEscapeLayer(event);
}

export function useEscapeLayer(close: (event: KeyboardEvent) => boolean | void, active = true): void {
	const latest = useLatest(close);
	useEffect(() => {
		if (!active) return;
		const layer: EscapeLayer = { close: (event) => latest.current(event) !== false };
		if (layers.length === 0) pageWindow?.addEventListener("keydown", onKeyDown);
		layers.push(layer);
		return () => {
			layers.splice(layers.indexOf(layer), 1);
			if (layers.length === 0) pageWindow?.removeEventListener("keydown", onKeyDown);
		};
	}, [active, latest]);
}
