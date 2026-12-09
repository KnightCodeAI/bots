// The supported way for feature code to reach outside React: events, timers, media queries and element sizes. Code
// under features/, shared/ and shell/ may not call useEffect, useLayoutEffect, setTimeout, setInterval or
// requestAnimationFrame itself (lint rule bots/no-raw-effects); a need these do not cover becomes a hook here.
import { type RefObject, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";

type Listenable = Window | Document | HTMLElement | MediaQueryList;

function useLatest<T>(value: T): RefObject<T> {
	const ref = useRef(value);
	useLayoutEffect(() => {
		ref.current = value;
	});
	return ref;
}

/** Calls `handler` for each `type` event on `target` while mounted. A null target listens to nothing. */
export function useEventListener<E extends Event = Event>(
	target: Listenable | RefObject<HTMLElement | null> | null | undefined,
	type: string,
	handler: (event: E) => void,
	options?: AddEventListenerOptions,
): void {
	const latest = useLatest(handler);
	const capture = options?.capture ?? false;
	const passive = options?.passive;
	const once = options?.once ?? false;
	useEffect(() => {
		const element = target && "current" in target ? target.current : target;
		if (!element) return;
		const listener = (event: Event) => latest.current(event as E);
		element.addEventListener(type, listener, { capture, passive, once });
		return () => element.removeEventListener(type, listener, { capture });
	}, [target, type, capture, passive, once, latest]);
}

/** Calls `callback` every `ms` milliseconds; null pauses it. */
export function useInterval(callback: () => void, ms: number | null): void {
	const latest = useLatest(callback);
	useEffect(() => {
		if (ms === null) return;
		const id = setInterval(() => latest.current(), ms);
		return () => clearInterval(id);
	}, [ms, latest]);
}

/** Calls `callback` once, `ms` milliseconds after `ms` was last set; null cancels it. */
export function useTimeout(callback: () => void, ms: number | null): void {
	const latest = useLatest(callback);
	useEffect(() => {
		if (ms === null) return;
		const id = setTimeout(() => latest.current(), ms);
		return () => clearTimeout(id);
	}, [ms, latest]);
}

/** Whether a CSS media query matches, kept current. */
export function useMediaQuery(query: string): boolean {
	return useSyncExternalStore(
		(onChange) => {
			const list = matchMedia(query);
			list.addEventListener("change", onChange);
			return () => list.removeEventListener("change", onChange);
		},
		() => matchMedia(query).matches,
		() => false,
	);
}

/** Calls `callback` with the element's size whenever it changes. */
export function useResizeObserver(
	ref: RefObject<Element | null>,
	callback: (entry: ResizeObserverEntry) => void,
): void {
	const latest = useLatest(callback);
	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		const observer = new ResizeObserver((entries) => {
			for (const entry of entries) latest.current(entry);
		});
		observer.observe(element);
		return () => observer.disconnect();
	}, [ref, latest]);
}
