import { ChevronRight, Wrench } from "../../primitives/icons/index.ts";
import { useState } from "react";

export function ToolActivity({ tools }: { tools: string[] }) {
	const [open, setOpen] = useState(false);
	if (tools.length === 0) return null;
	return (
		<div className="kb-tools">
			<button type="button" className="kb-tools__toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
				<Wrench size={12} />
				Used {tools.length} {tools.length === 1 ? "tool" : "tools"}
				<ChevronRight size={12} className="kb-tools__chevron" />
			</button>
			{open && (
				<ul className="kb-tools__list">
					{tools.map((tool, i) => (
						<li key={`${tool}-${i}`}>{tool}</li>
					))}
				</ul>
			)}
		</div>
	);
}
