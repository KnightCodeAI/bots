// The page card the chat shows when the bot makes or changes a page (see shared/cards.ts).
import type { FeatureCards } from "../../shared/cards.ts";
import { PageCard } from "./PageCard.tsx";

export const cards: FeatureCards = {
	page: ({ card, updatedBelow }) => <PageCard card={card} updatedBelow={updatedBelow} />,
};
