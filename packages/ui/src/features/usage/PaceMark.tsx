export function PaceMark({ percent, period }: { percent: number; period: "day" | "month" }) {
	return (
		<span
			className="kb-usage-meter__pace"
			style={{ left: `${percent}%` }}
			title={`Even pace: ${Math.round(percent)}% of the ${period} has gone`}
			aria-hidden
			data-ref="usage-pace"
		/>
	);
}
