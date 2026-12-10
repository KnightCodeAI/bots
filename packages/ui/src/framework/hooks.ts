// The supported way for feature code to reach outside React: events, timers, media queries and element sizes. Code
// under features/, shared/ and shell/ may not call useEffect, useLayoutEffect, setTimeout, setInterval or
// requestAnimationFrame itself (lint rule bots/no-raw-effects); a need these do not cover becomes a hook here.
import {
	type Dispatch,
	useCallback,
	type RefObject,
	type SetStateAction,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";

type Listenable = EventTarget;

/** The page's window and document, or null where there is none (server rendering, tests): what screens listen on. */
export const pageWindow: Window | null = typeof window === "undefined" ? null : window;
export const pageDocument: Document | null = typeof document === "undefined" ? null : document;

/** A ref that always holds the latest `value`, for a callback that outlives the render that made it (a drag's drop). */
export function useLatest<T>(value: T): RefObject<T> {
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

/** Calls `tick` with the frame's time on every animation frame while `running`; `tick` returning false stops the loop
 * until `running` turns false and true again. */
export function useAnimationFrame(tick: (now: number) => boolean | void, running: boolean): void {
	const latest = useLatest(tick);
	useEffect(() => {
		if (!running) return;
		let frame = requestAnimationFrame(function step(now) {
			if (latest.current(now) === false) return;
			frame = requestAnimationFrame(step);
		});
		return () => cancelAnimationFrame(frame);
	}, [running, latest]);
}

/** A local, editable copy of `value` that starts over from `value` whenever one of `deps` changes (by default, `value`
 * itself): a field showing a saved name, a highlight that returns to the top when the query changes. The reset happens
 * during render, so the stale copy is never shown. */
export function useDerivedState<T>(value: T, deps: readonly unknown[] = [value]): [T, Dispatch<SetStateAction<T>>] {
	const [state, setState] = useState(value);
	const [seen, setSeen] = useState(deps);
	if (deps.length !== seen.length || deps.some((dep, index) => !Object.is(dep, seen[index]))) {
		setSeen(deps);
		setState(value);
		return [value, setState];
	}
	return [state, setState];
}

/** Calls `measure` with the element after React has written the DOM and before the browser paints: whenever one of
 * `deps` changes, or after every render when `deps` is left out. For reading the layout React just made and answering
 * it in the same frame: a sliding indicator, an item gliding from its old place. `measure` may return a cleanup. */
export function useLayoutMeasure<E extends Element>(
	target: E | RefObject<E | null> | null | undefined,
	measure: (element: E) => void | (() => void),
	deps?: readonly unknown[],
): void {
	const latest = useLatest(measure);
	useLayoutEffect(
		() => {
			const element = target && "current" in target ? target.current : target;
			if (element) return latest.current(element);
		},
		// oxlint-disable-next-line react-hooks/exhaustive-deps -- the caller's deps decide when to measure; none means every render
		deps && [target, latest, ...deps],
	);
}

/** True for `ms` after the last poke (the user typing, say); re-renders only when it turns on or off. */
export function useMoment(ms = 1500): [boolean, () => void] {
	const [isOn, setOn] = useState(false);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	useEffect(() => () => clearTimeout(timer.current), []);
	const poke = useCallback(() => {
		setOn(true);
		clearTimeout(timer.current);
		timer.current = setTimeout(() => setOn(false), ms);
	}, [ms]);
	return [isOn, poke];
}

export interface PromiseState<T> {
	/** The latest result; kept while a newer load runs, so a redrawn diagram does not blink. */
	data?: T;
	/** Why the current load failed; cleared when it is retried or `deps` change. */
	error?: unknown;
	/** A load for the current `deps` is still running. */
	loading: boolean;
	retry: () => void;
}

const sameDeps = (a: readonly unknown[] | null, b: readonly unknown[] | null) =>
	a === b || (a !== null && b !== null && a.length === b.length && a.every((dep, index) => Object.is(dep, b[index])));

/** Runs `load` whenever one of `deps` changes, for something one component loads for itself (a file's signed URL, a
 * drawn formula); data screens share goes through useResource. A result that arrives after `deps` moved on is dropped
 * and its signal aborted. Null `deps` loads nothing. */
export function usePromise<T>(
	load: (signal: AbortSignal) => Promise<T>,
	deps: readonly unknown[] | null,
): PromiseState<T> {
	const latest = useLatest(load);
	const [current, setCurrent] = useState(deps);
	if (!sameDeps(current, deps)) setCurrent(deps);
	const [attempt, setAttempt] = useState(0);
	const [result, setResult] = useState<{
		data?: T;
		error?: unknown;
		deps?: readonly unknown[] | null;
		attempt?: number;
	}>({});
	useEffect(() => {
		if (current === null) return;
		const controller = new AbortController();
		latest.current(controller.signal).then(
			(data) => controller.signal.aborted || setResult({ data, deps: current, attempt }),
			(error: unknown) =>
				controller.signal.aborted || setResult((was) => ({ data: was.data, error, deps: current, attempt })),
		);
		return () => controller.abort();
	}, [current, attempt, latest]);
	const settled = result.deps === current && result.attempt === attempt;
	const retry = useCallback(() => setAttempt((count) => count + 1), []);
	return { data: result.data, error: settled ? result.error : undefined, loading: current !== null && !settled, retry };
}
