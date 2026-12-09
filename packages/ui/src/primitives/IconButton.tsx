import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx.ts";
import { Tooltip } from "./Tooltip.tsx";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
	label: string;
	icon: ReactNode;
	variant?: "raised" | "ghost";
	size?: 28 | 32 | 36;
	tooltip?: boolean;
}

export function IconButton({
	label,
	icon,
	variant = "raised",
	size = 36,
	tooltip = true,
	className,
	type = "button",
	style,
	...props
}: IconButtonProps) {
	const button = (
		<button
			type={type}
			aria-label={label}
			className={cx("kb-icon-button", variant === "raised" && "kb-hover-wash", `kb-icon-button--${variant}`, className)}
			style={{ width: size, height: size, ...style }}
			{...props}
		>
			{icon}
		</button>
	);
	return tooltip ? <Tooltip content={label}>{button}</Tooltip> : button;
}
