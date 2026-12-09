import { ToggleGroup as TogglePrimitive } from "radix-ui";
import type { ReactNode } from "react";
import { cx } from "./cx.ts";

export interface ToggleGroupItem {
	value: string;
	children: ReactNode;
	label?: string;
	disabled?: boolean;
}

interface Common {
	items: ToggleGroupItem[];
	label: string;
	className?: string;
}

export type ToggleGroupProps = Common &
	(
		| { type: "single"; value: string; onValueChange: (value: string) => void }
		| { type: "multiple"; value: string[]; onValueChange: (value: string[]) => void }
	);

export function ToggleGroup(props: ToggleGroupProps) {
	const { items, label, className } = props;
	const children = items.map((item) => (
		<TogglePrimitive.Item
			key={item.value}
			value={item.value}
			aria-label={item.label}
			disabled={item.disabled}
			className="kb-toggle-group__item"
		>
			{item.children}
		</TogglePrimitive.Item>
	));
	const rootClass = cx("kb-toggle-group", className);
	if (props.type === "single") {
		return (
			<TogglePrimitive.Root
				type="single"
				className={rootClass}
				aria-label={label}
				value={props.value}
				onValueChange={(next) => next && props.onValueChange(next)}
			>
				{children}
			</TogglePrimitive.Root>
		);
	}
	return (
		<TogglePrimitive.Root
			type="multiple"
			className={rootClass}
			aria-label={label}
			value={props.value}
			onValueChange={props.onValueChange}
		>
			{children}
		</TogglePrimitive.Root>
	);
}
