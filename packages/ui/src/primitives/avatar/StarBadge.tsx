export function StarBadge({ of, ...rest }: { of: { main?: boolean; manager?: boolean }; "data-ref"?: string }) {
	if (!of.main && !of.manager) return null;
	return (
		<span className="kb-star-badge" role="img" aria-label={of.main ? "Main Bot" : "Chief of Staff"} {...rest}>
			<svg viewBox="0 0 24 24" aria-hidden>
				<path
					d="M12 5.13L14.23 9.65L19.23 10.38L15.61 13.9L16.47 18.87L12 16.53L7.53 18.87L8.39 13.9L4.77 10.38L9.77 9.65Z"
					fill="currentColor"
					stroke="currentColor"
					strokeWidth={1.25}
					strokeLinejoin="round"
				/>
			</svg>
		</span>
	);
}
