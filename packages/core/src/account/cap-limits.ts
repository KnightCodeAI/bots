// The usage cap fields an owner may set, and a set of limits as it is saved.
import type { CapLimits } from "@bots/protocol";

/** Each cap: the limit's field, the period it counts over, and its unit. */
export const CAP_FIELDS = [
	{ field: "dailyUsd", period: "day", unit: "usd" },
	{ field: "monthlyUsd", period: "month", unit: "usd" },
	{ field: "dailyTokens", period: "day", unit: "tokens" },
	{ field: "monthlyTokens", period: "month", unit: "tokens" },
] as const;

/** A set of limits as saved: only positive, finite numbers, tokens whole. */
export function capLimits(limits: CapLimits | undefined): CapLimits {
	const out: CapLimits = {};
	for (const { field, unit } of CAP_FIELDS) {
		const value = limits?.[field];
		if (typeof value !== "number") continue;
		const rounded = unit === "tokens" ? Math.round(value) : Math.round(value * 100) / 100;
		// Checked after rounding: $0.004 rounds to 0 (no cap) and 1e307 dollars to Infinity.
		if (Number.isFinite(rounded) && rounded > 0) out[field] = rounded;
	}
	return out;
}
