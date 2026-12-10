// Drag a bot or group onto the sidebar's pinned area to pin it at a spot, within the area to reorder it, or back into
// the list to unpin it.
import type { Bot, Group } from "@bots/protocol";
import { type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAnimationFrame, useLatest, useLayoutMeasure } from "../framework/hooks.ts";
import { delay } from "../framework/time.ts";

export type SidebarItem = Bot | Group;

/** The two places an item can be dropped: the pinned area or the rest of the sidebar. */
export type DropArea = "pins" | "list";

/** The drag in progress: what is held, where it came from, and the area under the pointer. */
export interface PinDrag {
	item: SidebarItem;
	from: DropArea;
	over: DropArea | undefined;
	/** Over the pinned area: where among the other pinned items it would go. */
	index: number;
}

/** What an item's element spreads to become draggable. */
export interface PinDragHandlers {
	onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
	onDragStart: (event: { preventDefault: () => void }) => void;
}

/** Pixels the pointer travels before a press becomes a drag, so a click stays a click. */
const THRESHOLD = 5;
/** How close to the list's top or bottom edge the pointer scrolls it, and how fast. */
const EDGE = 48;
const SCROLL_STEP = 10;
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

/**
 * Pointer-driven drag for the sidebar. `drop` gets the final drag when the item is released over the sidebar; the
 * ghost then flies to the item's new place (or back home on a cancel) and lands on its avatar. Mouse and pen only:
 * touch keeps scrolling.
 */
export function usePinDrag(
	list: RefObject<HTMLElement | null>,
	drop: (drag: PinDrag) => void,
	renderGhost: (item: SidebarItem) => ReactNode,
) {
	const [drag, setDrag] = useState<PinDrag>();
	// A drag outlives the render that started it; it drops with the sidebar's latest state.
	const dropRef = useLatest(drop);
	const [ghost, setGhost] = useState<{ item: SidebarItem; landing: boolean }>();
	const ghostRef = useRef<HTMLDivElement>(null);
	const pointer = useRef({ x: 0, y: 0 });
	// While a drag is on: the list scrolls when the pointer nears its top or bottom edge.
	const [scrolling, setScrolling] = useState(false);
	useAnimationFrame(() => {
		scrollNearEdge(list.current, pointer.current.y);
	}, scrolling);

	const place = () => {
		const element = ghostRef.current;
		if (!element) return;
		const { x, y } = pointer.current;
		element.style.transform = `translate3d(${x - element.offsetWidth / 2}px, ${y - element.offsetHeight / 2}px, 0)`;
	};

	// The first frame of a new ghost, before paint, so it never flashes at the corner.
	useLayoutMeasure(ghostRef, () => {
		if (ghost && !ghost.landing) place();
	}, [ghost]);

	// Land after the drop has re-rendered the list, so the item's new element can be measured.
	useLayoutMeasure(
		ghostRef,
		(element) => {
			if (!ghost?.landing) return;
			// Only this landing's ghost: a drag started meanwhile has a ghost of its own.
			const done = () => setGhost((current) => (current === ghost ? undefined : current));
			// Animations only finish on rendered frames; a tab hidden mid-flight must not keep the ghost up.
			const fallback = new AbortController();
			void delay(600, fallback.signal).then(done, () => undefined);
			const stop = () => fallback.abort();
			const target = landingSpot(ghost.item.id, list.current);
			const from = element.querySelector("[data-avatar-box]")?.getBoundingClientRect();
			if (!target || !from || matchMedia("(prefers-reduced-motion: reduce)").matches) {
				element
					.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: "ease-out" })
					.finished.then(done, done);
				return stop;
			}
			const box = element.getBoundingClientRect();
			// Scale about the ghost's avatar so the avatar is what lands, at the target avatar's size.
			const originX = from.left + from.width / 2 - box.left;
			const originY = from.top + from.height / 2 - box.top;
			const toX = target.left + target.width / 2 - originX;
			const toY = target.top + target.height / 2 - originY;
			element.style.transformOrigin = `${originX}px ${originY}px`;
			element
				.animate(
					[
						{ transform: element.style.transform },
						{ transform: `translate3d(${toX}px, ${toY}px, 0) scale(${target.width / from.width})` },
					],
					{ duration: 240, easing: EASE_OUT, fill: "forwards" },
				)
				.finished.then(done, done);
			return stop;
		},
		[ghost, list],
	);

	const bind = (item: SidebarItem, from: DropArea): PinDragHandlers => ({
		// Links drag natively (their address); the pointer drag replaces that.
		onDragStart: (event) => event.preventDefault(),
		onPointerDown: (event) => {
			if (event.button !== 0 || event.pointerType === "touch" || event.ctrlKey || event.metaKey) return;
			const startX = event.clientX;
			const startY = event.clientY;
			let started = false;
			let current: PinDrag = { item, from, over: undefined, index: 0 };
			const move = (e: PointerEvent) => {
				pointer.current = { x: e.clientX, y: e.clientY };
				if (!started) {
					if (Math.hypot(e.clientX - startX, e.clientY - startY) < THRESHOLD) return;
					started = true;
					document.documentElement.dataset.kbDragging = "";
					setGhost({ item, landing: false });
					setScrolling(true);
				}
				place();
				const over = areaAt(e.clientX, e.clientY);
				const index = over === "pins" ? pinIndex(e.clientX, e.clientY, item.id, list.current) : 0;
				// Re-render only when the area or the spot changes; the ghost itself moves outside React.
				if (over !== current.over || index !== current.index) current = { item, from, over, index };
				setDrag(current);
			};
			const end = (commit: boolean) => {
				window.removeEventListener("pointermove", move);
				window.removeEventListener("pointerup", up);
				window.removeEventListener("pointercancel", cancel);
				window.removeEventListener("keydown", key, true);
				setScrolling(false);
				if (!started) return;
				delete document.documentElement.dataset.kbDragging;
				swallowNextClick();
				setDrag(undefined);
				if (commit && current.over) dropRef.current(current);
				setGhost({ item, landing: true });
			};
			const up = () => end(true);
			const cancel = () => end(false);
			const key = (e: KeyboardEvent) => {
				if (e.key !== "Escape") return;
				e.stopPropagation();
				end(false);
			};
			window.addEventListener("pointermove", move);
			window.addEventListener("pointerup", up);
			window.addEventListener("pointercancel", cancel);
			window.addEventListener("keydown", key, true);
		},
	});

	const ghostLayer = ghost
		? createPortal(
				<div ref={ghostRef} className="kb-pin-ghost" data-landing={ghost.landing ? "" : undefined} aria-hidden>
					{renderGhost(ghost.item)}
				</div>,
				document.body,
			)
		: null;

	/** The item whose ghost is flying to it: its avatar stays hidden until the ghost lands there. */
	const landing = ghost?.landing ? ghost.item.id : undefined;
	return { drag, landing, bind, ghostLayer };
}

/** Scrolls `list` a step toward the edge that `y` is near, if it is near one. */
function scrollNearEdge(list: HTMLElement | null, y: number): void {
	if (!list) return;
	const { top, bottom } = list.getBoundingClientRect();
	if (y < top + EDGE) list.scrollTop -= SCROLL_STEP;
	else if (y > bottom - EDGE) list.scrollTop += SCROLL_STEP;
}

/** The drop area under a point: the pinned area, anywhere else in the sidebar, or outside it. */
function areaAt(x: number, y: number): DropArea | undefined {
	const area = document.elementFromPoint(x, y)?.closest("[data-pin-drop]")?.getAttribute("data-pin-drop");
	return area === "pins" || area === "list" ? area : undefined;
}

/**
 * Where a point falls among the pinned items other than `id`, in reading order: before the first one whose middle it
 * has not passed. Layout positions, not drawn ones, so items gliding to their new places don't make it flicker.
 */
function pinIndex(x: number, y: number, id: string, list: HTMLElement | null): number {
	const pins = list?.querySelector<HTMLElement>('[data-pin-drop="pins"]');
	if (!pins) return 0;
	const column = pins.classList.contains("kb-pins--rail");
	const others = [...pins.querySelectorAll<HTMLElement>(":scope > [data-item-id]")].filter(
		(tile) => tile.dataset.itemId !== id,
	);
	const at = others.findIndex((tile) => {
		const base = (tile.offsetParent ?? pins).getBoundingClientRect();
		const top = base.top + tile.offsetTop;
		if (column) return y < top + tile.offsetHeight / 2;
		return y < top || (y < top + tile.offsetHeight && x < base.left + tile.offsetLeft + tile.offsetWidth / 2);
	});
	return at < 0 ? others.length : at;
}

/** The avatar the ghost lands on, when the item's element is in view in the list; otherwise it just fades. */
function landingSpot(id: string, list: HTMLElement | null): DOMRect | undefined {
	const avatar = list
		?.querySelector(`[data-item-id="${CSS.escape(id)}"]`)
		?.querySelector("[data-avatar-box]")
		?.getBoundingClientRect();
	const view = list?.getBoundingClientRect();
	if (!avatar || !view || avatar.bottom < view.top || avatar.top > view.bottom) return undefined;
	return avatar;
}

/** The click a drag's release fires on the element under it must not open that bot. */
function swallowNextClick(): void {
	const swallow = (event: MouseEvent) => {
		event.preventDefault();
		event.stopPropagation();
	};
	window.addEventListener("click", swallow, { capture: true, once: true });
	// No click comes when the release lands somewhere else; drop the listener so the next real click works.
	void delay(0).then(() => window.removeEventListener("click", swallow, { capture: true }));
}
