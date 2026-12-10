import type { HTMLAttributes } from "react";
import { cx } from "./cx.ts";

export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
	return <section className={cx("kb-card", className)} {...props} />;
}
