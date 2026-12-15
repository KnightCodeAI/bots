import type { InboxItem } from "@heygofer/protocol";
import { useState } from "react";
import { useTimeout } from "../../framework/hooks.ts";
import type { ScreenStep } from "../../client/cursor.ts";

import type { ControlMode } from "../../framework/agent-effect.ts";

export type { ControlMode };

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
	const [checked, setChecked] = useState(() => performance.now());
	const now = Math.max(checked, input.step?.at ?? 0);
	const mode = controlMode({ ...input, now });
	const staleAt = input.step ? input.step.at + AGENT_STEP_MS : undefined;
	useTimeout(
		() => setChecked(performance.now()),
		mode === "agent" && staleAt !== undefined ? Math.max(0, staleAt - now) + 50 : null,
	);
	return mode;
}
