import type { ButtonHTMLAttributes, Ref } from "react";
import { cx } from "./cx.ts";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
	ref?: Ref<HTMLButtonElement>;
	variant?: "primary" | "secondary" | "subtle";
	size?: "sm" | "md";
}

export function Button({ variant = "secondary", size = "md", className, type = "button", ...props }: ButtonProps) {
	return (
		<button
			type={type}
			className={cx("kb-button", "kb-hover-wash", `kb-button--${variant}`, `kb-button--${size}`, className)}
			{...props}
		/>
	);
}
