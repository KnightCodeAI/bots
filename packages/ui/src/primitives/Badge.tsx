import type { HTMLAttributes } from "react";
import { cx } from "./cx.ts";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
	tone?: "neutral" | "accent";
}

export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
	return <span className={cx("kb-badge", tone === "accent" && "kb-badge--accent", className)} {...props} />;
}
