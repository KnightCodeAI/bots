import { Type } from "typebox";

export const ROUTINE_COLORS = [
	"blue",
	"orange",
	"violet",
	"green",
	"pink",
	"teal",
	"yellow",
	"red",
	"indigo",
	"lime",
	"magenta",
	"sky",
	"brown",
	"slate",
] as const;

export const RoutineColorSchema = Type.Enum(ROUTINE_COLORS);
export type RoutineColor = (typeof ROUTINE_COLORS)[number];

export function freeRoutineColor(taken: readonly (string | undefined)[]): RoutineColor {
	const uses = new Map<string, number>();
	for (const color of taken) if (color) uses.set(color, (uses.get(color) ?? 0) + 1);
	let best: RoutineColor = ROUTINE_COLORS[0];
	for (const color of ROUTINE_COLORS) if ((uses.get(color) ?? 0) < (uses.get(best) ?? 0)) best = color;
	return best;
}
