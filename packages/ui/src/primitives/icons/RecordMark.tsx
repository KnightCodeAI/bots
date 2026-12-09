/** Teach a task's mark: a record button, a solid dot in a ring. */
export function RecordMark() {
	return (
		<svg width={14} height={14} viewBox="0 0 14 14" className="kb-record-icon" aria-hidden>
			<circle cx={7} cy={7} r={5.75} fill="none" stroke="currentColor" strokeWidth={1.5} />
			<circle cx={7} cy={7} r={3.5} fill="currentColor" />
		</svg>
	);
}
