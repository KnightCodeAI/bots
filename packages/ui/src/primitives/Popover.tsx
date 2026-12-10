import { Popover as PopoverPrimitive } from "radix-ui";
import type { ReactElement, ReactNode } from "react";
import { cx } from "./cx.ts";
import { useLayer } from "../framework/layer.tsx";

export interface PopoverProps {
	trigger: ReactElement;
	children: ReactNode;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	align?: "start" | "center" | "end";
	side?: "top" | "right" | "bottom" | "left";
	sideOffset?: number;
	label?: string;
	className?: string;
	onOpenAutoFocus?: (event: Event) => void;
}

export function Popover({
	trigger,
	children,
	open,
	onOpenChange,
	align = "start",
	side = "bottom",
	sideOffset = 6,
	label,
	className,
	onOpenAutoFocus,
}: PopoverProps) {
	const layer = useLayer();
	return (
		<PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
			<PopoverPrimitive.Trigger asChild>{trigger}</PopoverPrimitive.Trigger>
			<PopoverPrimitive.Portal container={layer}>
				<PopoverPrimitive.Content
					aria-label={label}
					className={cx("kb-floating", className)}
					align={align}
					side={side}
					sideOffset={sideOffset}
					collisionPadding={8}
					onOpenAutoFocus={onOpenAutoFocus}
				>
					{children}
				</PopoverPrimitive.Content>
			</PopoverPrimitive.Portal>
		</PopoverPrimitive.Root>
	);
}
