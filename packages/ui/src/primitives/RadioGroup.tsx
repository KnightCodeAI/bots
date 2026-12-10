import { RadioGroup as RadioPrimitive } from "radix-ui";
import { type ReactNode, type RefObject, useRef } from "react";
import { useLayoutMeasure } from "../framework/hooks.ts";
import { cx } from "./cx.ts";

export interface RadioOption {
	value: string;
	label: ReactNode;
	disabled?: boolean;
}

export interface RadioGroupProps {
	value: string;
	onValueChange: (value: string) => void;
	options: RadioOption[];
	label: string;
	orientation?: "vertical" | "horizontal";
	className?: string;
}

const PATH: [number, number][] = [
	[0, 0],
	[14, 0.03],
	[28, 0.15],
	[42, 0.31],
	[56, 0.48],
	[70, 0.62],
	[83, 0.75],
	[97, 0.84],
	[111, 0.91],
	[125, 0.95],
	[150, 0.985],
	[180, 1],
];
const DURATION = 180;

function useTravellingDot(root: RefObject<HTMLDivElement | null>, value: string) {
	const last = useRef<DOMRect | null>(null);
	useLayoutMeasure(
		root,
		(element) => {
			const item = element.querySelector<HTMLElement>('[role="radio"][data-state="checked"]');
			const dot = item?.querySelector<HTMLElement>(".kb-radio__dot");
			const rect = item?.getBoundingClientRect() ?? null;
			const from = last.current;
			last.current = rect;
			if (!dot || !rect || !from || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
			const dx = from.left - rect.left;
			const dy = from.top - rect.top;
			const distance = Math.hypot(dx, dy);
			if (distance < 1) return;
			const bow = distance * 0.3;
			const px = -dy / distance;
			const py = dx / distance;
			const frames = PATH.map(([t, p]) => {
				const rest = 1 - p;
				const side = bow * Math.sin(Math.PI * p);
				return {
					offset: t / DURATION,
					transform: `translate(${dx * rest + px * side}px, ${dy * rest + py * side}px)`,
					opacity: Math.min(1, t / 60),
				};
			});
			dot.animate(frames, { duration: DURATION, easing: "linear" });
		},
		[value],
	);
}

export function RadioGroup({
	value,
	onValueChange,
	options,
	label,
	orientation = "vertical",
	className,
}: RadioGroupProps) {
	const root = useRef<HTMLDivElement>(null);
	useTravellingDot(root, value);
	return (
		<RadioPrimitive.Root
			ref={root}
			className={cx("kb-radio-group", orientation === "horizontal" && "kb-radio-group--row", className)}
			value={value}
			onValueChange={onValueChange}
			aria-label={label}
			orientation={orientation}
		>
			{options.map((option) => {
				const id = `kb-radio-${label}-${option.value}`.replace(/\s+/g, "-");
				return (
					<div key={option.value} className="kb-choice" data-disabled={option.disabled || undefined}>
						<RadioPrimitive.Item id={id} value={option.value} disabled={option.disabled} className="kb-radio">
							<span className="kb-radio__dot" aria-hidden />
						</RadioPrimitive.Item>
						<label htmlFor={id} className="kb-choice__label">
							{option.label}
						</label>
					</div>
				);
			})}
		</RadioPrimitive.Root>
	);
}
