import type { CapLimits } from "@heygofer/protocol";

export const CAP_FIELDS = [
	{ field: "dailyUsd", period: "day", unit: "usd" },
	{ field: "monthlyUsd", period: "month", unit: "usd" },
	{ field: "dailyTokens", period: "day", unit: "tokens" },
	{ field: "monthlyTokens", period: "month", unit: "tokens" },
] as const;

export function capLimits(limits: CapLimits | undefined): CapLimits {
	const out: CapLimits = {};
	for (const { field, unit } of CAP_FIELDS) {
		const value = limits?.[field];
		if (typeof value !== "number") continue;
		const rounded = unit === "tokens" ? Math.round(value) : Math.round(value * 100) / 100;
		if (Number.isFinite(rounded) && rounded > 0) out[field] = rounded;
	}
	return out;
}
