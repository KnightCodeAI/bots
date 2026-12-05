// A bot's usage caps as four fields (its settings use CapFields), and the check that turns typed caps into limits
// (the Usage page's Model use editor shares it).
import type { CapLimits } from "@knightcode/bots-protocol";
import { useEffect, useState } from "react";
import { Input } from "../primitives/Input.tsx";

const FIELDS = [
	{ field: "dailyUsd", label: "Per day", unit: "usd" },
	{ field: "monthlyUsd", label: "Per month", unit: "usd" },
	{ field: "dailyTokens", label: "Tokens per day", unit: "tokens" },
	{ field: "monthlyTokens", label: "Tokens per month", unit: "tokens" },
] as const;

type Draft = Record<(typeof FIELDS)[number]["field"], string>;
const draftOf = (limits: CapLimits | undefined): Draft =>
	Object.fromEntries(FIELDS.map(({ field }) => [field, limits?.[field] ? String(limits[field]) : ""])) as Draft;

/** The limits a draft holds, or undefined when one is not a cap: empty is none, dollars 0 or more, tokens whole. */
export function limitsOf(draft: Draft): CapLimits | undefined {
	const limits: CapLimits = {};
	for (const { field, unit } of FIELDS) {
		const raw = draft[field].trim().replace(/[$,\s]/g, "");
		if (raw === "") continue;
		const value = Number(raw);
		if (!Number.isFinite(value) || value < 0 || (unit === "tokens" && !Number.isInteger(value))) return undefined;
		if (value > 0) limits[field] = value;
	}
	return limits;
}

/** Four fields for one set of caps; each saves when it loses focus or on Enter. */
export function CapFields({
	limits,
	onSave,
	label,
}: {
	limits: CapLimits | undefined;
	onSave: (limits: CapLimits) => Promise<unknown>;
	label: string;
}) {
	const [draft, setDraft] = useState(() => draftOf(limits));
	const [problem, setProblem] = useState<string>();
	const saved = JSON.stringify(limits ?? {});
	useEffect(() => setDraft(draftOf(JSON.parse(saved) as CapLimits)), [saved]);
	const save = () => {
		const next = limitsOf(draft);
		if (!next)
			return setProblem("Use a number: dollars like 2.50, tokens as a whole number. Leave a field empty for no cap.");
		setProblem(undefined);
		if (JSON.stringify(next) !== saved) void onSave(next).catch(() => setProblem("That did not save. Try again."));
	};
	return (
		<div className="kb-caps__editor">
			<div className="kb-caps__fields" role="group" aria-label={label}>
				{FIELDS.map(({ field, label: name, unit }) => (
					<label key={field} className="kb-caps__field">
						<span className="kb-caps__field-name">{name}</span>
						<span className="kb-caps__input" data-unit={unit}>
							{unit === "usd" && <span className="kb-caps__prefix">$</span>}
							<Input
								aria-label={`${label}: ${name.toLowerCase()}`}
								inputMode={unit === "usd" ? "decimal" : "numeric"}
								placeholder="No cap"
								value={draft[field]}
								onChange={(event) => {
									setDraft((current) => ({ ...current, [field]: event.target.value }));
									setProblem(undefined);
								}}
								onBlur={save}
								onKeyDown={(event) => {
									if (event.key === "Enter") save();
								}}
							/>
						</span>
					</label>
				))}
			</div>
			{problem && (
				<span className="kb-caps__problem" role="alert">
					{problem}
				</span>
			)}
		</div>
	);
}
