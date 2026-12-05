// A small icon button that copies text: its icon morphs into a tick for a moment once the text is on the clipboard,
// and a screen reader hears "Copied". Both icons stay in the button so the swap is a cross-fade, not a jump.
import { Check, Copy } from "../icons/index.ts";
import { type ReactNode, useEffect, useRef, useState } from "react";

export interface CopyButtonProps {
	/** What goes on the clipboard; a function is read at the moment of the click. */
	text: string | (() => string);
	/** The button's accessible name, starting with a verb: "Copy email address". */
	label: string;
	/** A tooltip on hover; none by default. */
	title?: string;
	/** The resting icon; the copy icon by default. */
	icon?: ReactNode;
	/** Icon size in px. */
	size?: number;
	/** The button's class, in place of the default small icon-button look. */
	className?: string;
	/** Called when the browser refused the clipboard write. */
	onBlocked?: () => void;
}

/** How long the tick stays before the icon turns back. */
const TICK_MS = 1500;

export function CopyButton({
	text,
	label,
	title,
	icon,
	size = 14,
	className = "kb-hover-actions__button",
	onBlocked,
}: CopyButtonProps) {
	const [copied, setCopied] = useState(false);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	useEffect(() => () => clearTimeout(timer.current), []);
	const copy = () => {
		const value = typeof text === "function" ? text() : text;
		const write = navigator.clipboard?.writeText(value);
		if (!write) return onBlocked?.();
		void write.then(
			() => {
				setCopied(true);
				clearTimeout(timer.current);
				timer.current = setTimeout(() => setCopied(false), TICK_MS);
			},
			() => onBlocked?.(),
		);
	};
	return (
		<>
			<button
				type="button"
				className={className}
				aria-label={label}
				title={title}
				data-copied={copied ? "" : undefined}
				onClick={copy}
			>
				<span className="kb-copy-swap" aria-hidden>
					<span className="kb-copy-swap__icon kb-copy-swap__icon--rest">{icon ?? <Copy size={size} />}</span>
					<span className="kb-copy-swap__icon kb-copy-swap__icon--done">
						<Check size={size} />
					</span>
				</span>
			</button>
			{/* Rendered empty first, so the word is announced when it appears. */}
			<span role="status" className="kb-visually-hidden">
				{copied ? "Copied" : ""}
			</span>
		</>
	);
}
