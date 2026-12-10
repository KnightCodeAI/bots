import { ROUTINE_COLORS, type Routine, type RoutineColor } from "@bots/protocol";

/** A routine's colour: its own, or for one saved before routines had colours, one from its place in the account. */
export function routineColor(
	routine: Pick<Routine, "id" | "color"> | undefined,
	order: readonly string[],
): RoutineColor {
	if (routine?.color) return routine.color;
	const index = routine ? order.indexOf(routine.id) : -1;
	return ROUTINE_COLORS[(index < 0 ? 0 : index) % ROUTINE_COLORS.length]!;
}
