import type { FeatureCards } from "../../shared/cards.ts";
import { RoutineCard } from "./RoutineCard.tsx";

export const cards: FeatureCards = {
	routine: ({ card }) => <RoutineCard card={card} />,
};
