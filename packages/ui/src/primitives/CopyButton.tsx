import { Check, Copy } from "./icons/index.ts";
import type { ReactNode } from "react";
import { useMoment } from "../framework/hooks.ts";

export interface CopyButtonProps {
	text: string | (() => string);
	label: string;
	title?: string;
	icon?: ReactNode;
	size?: number;
	className?: string;
	onBlocked?: () => void;
}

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
	const [copied, tick] = useMoment(TICK_MS);
	const copy = () => {
		const value = typeof text === "function" ? text() : text;
		const write = navigator.clipboard?.writeText(value);
		if (!write) return onBlocked?.();
		void write.then(
			() => tick(),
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
