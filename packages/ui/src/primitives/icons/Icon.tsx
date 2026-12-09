import { type ForwardRefExoticComponent, forwardRef, type RefAttributes, type SVGProps } from "react";

export type IconPaths = readonly string[];

export type IconProps = Omit<SVGProps<SVGSVGElement>, "ref" | "children"> & {
	size?: number | string;
	color?: string;
	strokeWidth?: number | string;
};

export type IconComponent = ForwardRefExoticComponent<IconProps & RefAttributes<SVGSVGElement>>;

export function createIcon(name: string, paths: IconPaths): IconComponent {
	const base = `kb-icon kb-icon-${name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()}`;
	const Icon = forwardRef<SVGSVGElement, IconProps>(function Icon(
		{ size = 24, color = "currentColor", strokeWidth = 2, className, ...rest },
		ref,
	) {
		return (
			<svg
				ref={ref}
				xmlns="http://www.w3.org/2000/svg"
				width={size}
				height={size}
				viewBox="0 0 24 24"
				fill="none"
				stroke={color}
				strokeWidth={strokeWidth}
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden={rest["aria-label"] || rest["aria-labelledby"] ? undefined : true}
				className={className ? `${base} ${className}` : base}
				{...rest}
			>
				{paths.map((d) => (
					<path key={d} d={d} />
				))}
			</svg>
		);
	});
	Icon.displayName = name;
	return Icon;
}
