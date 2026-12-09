// The routine card the chat shows when the bot schedules a routine (see shared/cards.ts).
import type { FeatureCards } from "../../shared/cards.ts";
import { RoutineCard } from "./RoutineCard.tsx";

export const cards: FeatureCards = {
	routine: ({ card }) => <RoutineCard card={card} />,
};
