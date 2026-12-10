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

/**
 * Lays `layer` over `target` every animation frame, at its box and clipped wherever an ancestor of it clips (a pane
 * sliding, scrolled or closing), so one element can stand in several places without being moved in the DOM. A null
 * target leaves the layer where it was.
 */
export function useFollowBox(layer: RefObject<HTMLElement | null>, target: HTMLElement | null): void {
	useLayoutEffect(() => {
		const element = layer.current;
		if (!element || !target) return;
		const clips: Element[] = [];
		for (let at = target.parentElement; at && at !== document.body; at = at.parentElement)
			if (getComputedStyle(at).overflow !== "visible") clips.push(at);
		let last = "";
		let next = 0;
		const follow = () => {
			next = requestAnimationFrame(follow);
			const frame = target.getBoundingClientRect();
			let { top, right, bottom, left } = frame;
			for (const clip of clips) {
				const box = clip.getBoundingClientRect();
				top = Math.max(top, box.top);
				right = Math.min(right, box.right);
				bottom = Math.min(bottom, box.bottom);
				left = Math.max(left, box.left);
			}
			const inset = [top - frame.top, frame.right - right, frame.bottom - bottom, left - frame.left].map((edge) =>
				Math.max(0, edge),
			);
			const key = `${frame.left},${frame.top},${frame.width},${frame.height},${inset}`;
			if (key === last) return;
			last = key;
			// left/top, not a transform: layout snaps them to pixels, so what is laid over stays as sharp as in place.
			element.style.left = `${frame.left}px`;
			element.style.top = `${frame.top}px`;
			element.style.width = `${frame.width}px`;
			element.style.height = `${frame.height}px`;
			element.style.clipPath = inset.some((edge) => edge > 0)
				? `inset(${inset.map((edge) => `${edge}px`).join(" ")})`
				: "";
		};
		follow();
		return () => cancelAnimationFrame(next);
	}, [layer, target]);
}

/** Tells the frame's window `message` at `origin` whenever the message changes (by its JSON), while `origin` is
 * given: the frame is ready to hear it. */
export function usePostMessage(
	frame: RefObject<HTMLIFrameElement | null>,
	origin: string | null,
	message: unknown,
): void {
	const text = JSON.stringify(message);
	useEffect(() => {
		if (origin !== null) frame.current?.contentWindow?.postMessage(JSON.parse(text) as unknown, origin);
	}, [frame, origin, text]);
}

/** Calls `callback` (its latest version) when the component unmounts: a microphone left open, a borrowed element. */
export function useUnmount(callback: () => void): void {
	const latest = useLatest(callback);
	useEffect(() => () => latest.current(), [latest]);
}

/**
 * Slides `target()` from where it was to where it is whenever `key` changes, with `options`: its box is read after
 * every commit, so the change animates from the box it had at the last one. Nothing moves with reduced motion.
 */
export function useFlip(
	target: () => HTMLElement | null | undefined,
	key: unknown,
	options: { duration: number; easing: (element: HTMLElement) => string },
): void {
	const last = useRef<{ key: unknown; box: DOMRect | null }>({ key, box: null });
	useLayoutEffect(() => {
		const element = target();
		const box = element?.getBoundingClientRect() ?? null;
		const was = last.current;
		last.current = { key, box };
		if (Object.is(was.key, key) || !was.box || !box || !element || typeof element.animate !== "function") return;
		if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const dx = was.box.left - box.left;
		const dy = was.box.top - box.top;
		if (!dx && !dy) return;
		element.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
			duration: options.duration,
			easing: options.easing(element),
		});
	});
}
