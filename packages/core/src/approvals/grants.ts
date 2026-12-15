import type { Grant } from "@heygofer/protocol";
import type { ActionIntent } from "../actions/actions.ts";

const matches = (pattern: string, target: string) => {
	const [p, t] = [pattern.trim().toLowerCase(), target.toLowerCase()];
	return p.endsWith("*") ? t.startsWith(p.slice(0, -1)) : p === t;
};

export function withinGrant(
	grant: Grant,
	intent: ActionIntent,
	used: { day: number; run: number } = { day: 0, run: 0 },
): boolean {
	if (!grant.actions.includes(intent.tool)) return false;
	if (intent.target === undefined || !grant.targets.some((pattern) => matches(pattern, intent.target!))) return false;
	if (grant.limits.perDay !== undefined && used.day >= grant.limits.perDay) return false;
	if (grant.limits.perRun !== undefined && used.run >= grant.limits.perRun) return false;
	return true;
}
