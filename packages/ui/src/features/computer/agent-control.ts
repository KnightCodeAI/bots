import type { InboxItem } from "@bots/protocol";
import { useEffect, useState } from "react";
import type { ScreenStep } from "../../client/cursor.ts";

export type ControlMode = "agent" | "asking" | "user" | "watching";

export const AGENT_STEP_MS = 90_000;

export interface ControlInput {
	working: boolean;
	step: ScreenStep | undefined;
	now: number;
	controlling: boolean;
	asking: boolean;
}

export function controlMode({ working, step, now, controlling, asking }: ControlInput): ControlMode {
	if (controlling) return "user";
	if (asking) return "asking";
	if (working && step && now - step.at < AGENT_STEP_MS) return "agent";
	return "watching";
}

export function openTakeover(
	items: readonly InboxItem[] | undefined,
	botId: string,
): { entryId: string; reason: string } | undefined {
	const item = items?.find((it) => it.kind === "takeover" && it.botId === botId && !it.done && it.entryId);
	return item?.entryId ? { entryId: item.entryId, reason: item.title } : undefined;
}

export function useControlMode(input: Omit<ControlInput, "now">): ControlMode {
	const [, setTick] = useState(0);
	const mode = controlMode({ ...input, now: performance.now() });
	const staleAt = input.step ? input.step.at + AGENT_STEP_MS : undefined;
	useEffect(() => {
		if (mode !== "agent" || staleAt === undefined) return;
		const timer = setTimeout(() => setTick((tick) => tick + 1), Math.max(0, staleAt - performance.now()) + 50);
		return () => clearTimeout(timer);
	}, [mode, staleAt]);
	return mode;
}
