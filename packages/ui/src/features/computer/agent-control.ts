// Who has the bot's screen, as its frame shows it. The bot is in control while it works its computer (a step on it
// within the last while of a run); the owner while they hold it; and when the bot asks the owner to take over (to sign
// in, or pass a check) the screen is theirs to take. Watching is the rest: nobody acting.
import type { InboxItem } from "@bots/protocol";
import { useState } from "react";
import { useTimeout } from "../../framework/hooks.ts";
import type { ScreenStep } from "../../client/cursor.ts";

import type { ControlMode } from "../../framework/agent-effect.ts";

export type { ControlMode };

/** A step this recent, in a run still going, keeps the bot in control: it may be reading or thinking between steps. */
export const AGENT_STEP_MS = 90_000;

export interface ControlInput {
	/** The bot's run is going. */
	working: boolean;
	step: ScreenStep | undefined;
	/** performance.now(). */
	now: number;
	/** The owner holds the screen. */
	controlling: boolean;
	/** The bot asked the owner to take over, and that request is open. */
	asking: boolean;
}

export function controlMode({ working, step, now, controlling, asking }: ControlInput): ControlMode {
	if (controlling) return "user";
	if (asking) return "asking";
	if (working && step && now - step.at < AGENT_STEP_MS) return "agent";
	return "watching";
}

/** The bot's open takeover request, if it has one: its chat entry and what it needs. */
export function openTakeover(
	items: readonly InboxItem[] | undefined,
	botId: string,
): { entryId: string; reason: string } | undefined {
	const item = items?.find((it) => it.kind === "takeover" && it.botId === botId && !it.done && it.entryId);
	return item?.entryId ? { entryId: item.entryId, reason: item.title } : undefined;
}

/**
 * The mode now, and again when the bot's last step goes stale (no event marks that moment, so a timer does).
 */
export function useControlMode(input: Omit<ControlInput, "now">): ControlMode {
	// The clock as of the last check; a step newer than it is fresh (steps are stamped on arrival, on the same clock).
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
