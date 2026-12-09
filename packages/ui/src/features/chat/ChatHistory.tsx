import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";

export interface HistoryMessage {
	id: string;
	text: string;
}

export interface ChatHistoryProps {
	open: boolean;
	messages: HistoryMessage[];
	scroller: RefObject<HTMLDivElement | null>;
	color?: string;
	onClose: () => void;
}

const OPEN_MS = 340;
const CLOSE_MS = 260;
const STAGGER_MS = 25;
const FLY_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const OFFSCREEN_LIFT = 200;
const PICK_TOP = 64;

function homeOf(scroller: HTMLElement, id: string): HTMLElement | null {
	return scroller.querySelector<HTMLElement>(`[data-entry="${CSS.escape(id)}"] .kb-bubble`);
}

function homeOffset(scroller: HTMLElement, home: HTMLElement | null, bubble: HTMLElement): Keyframe {
	const lift = (dy: number) => ({ transform: `translate(0px, ${dy}px)`, filter: "blur(4px)", opacity: 0 });
	if (!home) return lift(-OFFSCREEN_LIFT);
	const from = home.getBoundingClientRect();
	const box = scroller.getBoundingClientRect();
	if (from.bottom <= box.top) return lift(-OFFSCREEN_LIFT);
	if (from.top >= box.bottom) return lift(OFFSCREEN_LIFT);
	const to = bubble.getBoundingClientRect();
	return {
		transform: `translate(${from.right - to.right}px, ${from.top - to.top}px)`,
		filter: "blur(0px)",
		opacity: 1,
	};
}

function fly(
	list: HTMLElement,
	scroller: HTMLElement,
	direction: "in" | "out",
	emptied: Set<HTMLElement>,
): Promise<unknown> {
	const bubbles = [...list.querySelectorAll<HTMLElement>("[data-history-id]")];
	const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
	list.dataset.flying = "";
	const flights = Promise.allSettled(
		bubbles.map((bubble, i) => {
			const home = homeOf(scroller, bubble.dataset.historyId!);
			const away = homeOffset(scroller, home, bubble);
			const land = () => {
				if (!home) return;
				home.style.visibility = "";
				emptied.delete(home);
				bubble.style.visibility = "hidden";
			};
			if (direction === "in" && home) {
				home.style.visibility = "hidden";
				emptied.add(home);
			}
			const here = { transform: "translate(0px, 0px)", filter: "blur(0px)", opacity: 1 };
			if (reduced) {
				if (direction === "out") land();
				return Promise.resolve();
			}
			const frames = direction === "in" ? [away, here] : [here, away];
			const delay = direction === "in" ? Math.min((bubbles.length - 1 - i) * STAGGER_MS, 300) : 0;
			const flight = bubble.animate(frames, {
				duration: direction === "in" ? OPEN_MS : CLOSE_MS,
				delay,
				easing: FLY_EASE,
				fill: "both",
			}).finished;
			return direction === "out" ? flight.then(land) : flight;
		}),
	);
	return flights.then(() => delete list.dataset.flying);
}

export function ChatHistory({ open, messages, scroller, color, onClose }: ChatHistoryProps) {
	const [shown, setShown] = useState(open);
	const [closing, setClosing] = useState(false);
	const list = useRef<HTMLOListElement>(null);
	const emptied = useRef(new Set<HTMLElement>());
	useEffect(
		() => () => {
			for (const home of emptied.current) home.style.visibility = "";
			emptied.current.clear();
		},
		[],
	);

	useLayoutEffect(() => {
		if (open) {
			setShown(true);
			setClosing(false);
		} else if (shown) setClosing(true);
	}, [open, shown]);

	useLayoutEffect(() => {
		if (!shown || closing || !list.current || !scroller.current) return;
		const composer = scroller.current.parentElement?.querySelector<HTMLElement>(
			'[data-ref="composer-dock"] .kb-composer',
		);
		if (composer) {
			const gap = scroller.current.getBoundingClientRect().bottom - composer.getBoundingClientRect().top;
			list.current.style.setProperty("--kb-history-composer", `${Math.max(0, gap)}px`);
		}
		list.current.scrollTop = list.current.scrollHeight;
		void fly(list.current, scroller.current, "in", emptied.current);
		list.current.querySelector<HTMLButtonElement>("li:last-child button")?.focus({ preventScroll: true });
	}, [shown, closing, scroller]);

	useEffect(() => {
		const el = scroller.current;
		if (!el) return;
		el.inert = shown && !closing;
		return () => {
			el.inert = false;
		};
	}, [shown, closing, scroller]);

	useLayoutEffect(() => {
		if (!closing || !list.current || !scroller.current) return;
		let live = true;
		void fly(list.current, scroller.current, "out", emptied.current).then(() => {
			for (const home of emptied.current) home.style.visibility = "";
			emptied.current.clear();
			if (!live) return;
			setShown(false);
			setClosing(false);
		});
		return () => {
			live = false;
		};
	}, [closing, scroller]);

	if (!shown) return null;

	const pick = (id: string) => {
		const el = scroller.current;
		const target = el?.querySelector<HTMLElement>(`[data-entry="${CSS.escape(id)}"]`);
		if (el && target) {
			el.scrollTop += target.getBoundingClientRect().top - el.getBoundingClientRect().top - PICK_TOP;
		}
		onClose();
	};

	return (
		<div
			className="kb-history"
			data-state={closing ? "closing" : "open"}
			onPointerDown={(event) => {
				if (!(event.target as HTMLElement).closest("[data-history-id]")) onClose();
			}}
			onKeyDown={(event) => {
				if (event.key !== "Escape") return;
				event.stopPropagation();
				onClose();
				document.querySelector<HTMLElement>('[data-ref="history-toggle"]')?.focus();
			}}
		>
			<div className="kb-history__backdrop" aria-hidden />
			<ol ref={list} className="kb-history__list" aria-label="Your messages">
				{messages.map((message) => (
					<li key={message.id} className="kb-entry--user">
						<button
							type="button"
							className="kb-bubble kb-history__bubble"
							data-history-id={message.id}
							data-bot-color={color}
							onClick={() => pick(message.id)}
						>
							{message.text.trim() || "Attachment"}
						</button>
					</li>
				))}
			</ol>
		</div>
	);
}
