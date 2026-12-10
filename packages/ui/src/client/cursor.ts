export interface BotCursor {
	x: number;
	y: number;
	click: boolean;
	seq: number;
	clickSeq: number;
	movedAt: number | null;
	msSinceMove: number | null;
}

export const cursorKey = (botId: string): string => `cursor:${botId}`;

export function stepCursor(
	prev: BotCursor | undefined,
	event: { x: number; y: number; click: boolean },
	now: number,
): BotCursor {
	const movedAt = prev && (prev.x !== event.x || prev.y !== event.y) ? now : (prev?.movedAt ?? null);
	return {
		x: event.x,
		y: event.y,
		click: event.click,
		seq: (prev?.seq ?? 0) + 1,
		clickSeq: (prev?.clickSeq ?? 0) + (event.click ? 1 : 0),
		movedAt,
		msSinceMove: movedAt === null ? null : now - movedAt,
	};
}

export interface ScreenStep {
	label: string;
	at: number;
	seq: number;
}

export const screenStepKey = (botId: string): string => `screen-step:${botId}`;

export function stepScreen(prev: ScreenStep | undefined, label: string, now: number): ScreenStep {
	return { label, at: now, seq: (prev?.seq ?? 0) + 1 };
}
