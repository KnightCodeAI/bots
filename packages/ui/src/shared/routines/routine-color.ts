import { ROUTINE_COLORS, type Routine, type RoutineColor } from "@bots/protocol";

export const routineColor = (routine: Pick<Routine, "color"> | undefined): RoutineColor =>
	routine?.color ?? ROUTINE_COLORS[0];
