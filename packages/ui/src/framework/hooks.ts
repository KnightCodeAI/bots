import { type RefObject, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";

type Listenable = Window | Document | HTMLElement | MediaQueryList;

function useLatest<T>(value: T): RefObject<T> {
	const ref = useRef(value);
	useLayoutEffect(() => {
		ref.current = value;
	});
	return ref;
}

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

export function useInterval(callback: () => void, ms: number | null): void {
	const latest = useLatest(callback);
	useEffect(() => {
		if (ms === null) return;
		const id = setInterval(() => latest.current(), ms);
		return () => clearInterval(id);
	}, [ms, latest]);
}

export function useTimeout(callback: () => void, ms: number | null): void {
	const latest = useLatest(callback);
	useEffect(() => {
		if (ms === null) return;
		const id = setTimeout(() => latest.current(), ms);
		return () => clearTimeout(id);
	}, [ms, latest]);
}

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
