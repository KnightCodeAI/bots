import { ROUTINE_COLORS, type Routine, type RoutineColor } from "@bots/protocol";

export function routineColor(
	routine: Pick<Routine, "id" | "color"> | undefined,
	order: readonly string[],
): RoutineColor {
	if (routine?.color) return routine.color;
	const index = routine ? order.indexOf(routine.id) : -1;
	return ROUTINE_COLORS[(index < 0 ? 0 : index) % ROUTINE_COLORS.length]!;
}
