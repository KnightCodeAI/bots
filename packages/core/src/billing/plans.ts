import { unitCost } from "./balance.ts";

export const PLAN = {
	priceCents: 1000,
	trialDays: 3,
	includedComputerHours: 60,
	trialComputerHours: 6,
	storageGb: 10,
} as const;
export const TOP_UP_PRESETS = [500, 1500, 2500] as const;
export const MIN_TOP_UP_CENTS = 500;
export const MARKUP = 1.1;

export const creditsForPayment = (paidCents: number, feeCents: number) =>
	Math.max(0, Math.floor((paidCents - feeCents) / MARKUP));

export const computerHoursCredits = (hours: number) => hours * 12 * unitCost("computer");

export type PlanStatus = "none" | "trialing" | "active" | "lapsed";
export type Feature = "sign_in" | "history" | "export" | "chat" | "routines" | "computer" | "bank" | "composio_overage";

export function planAllows(status: PlanStatus, feature: Feature): boolean {
	if (feature === "sign_in" || feature === "history" || feature === "export") return true;
	if (status === "lapsed") return feature === "chat";
	if (status === "trialing") return feature !== "bank" && feature !== "composio_overage";
	return true;
}
