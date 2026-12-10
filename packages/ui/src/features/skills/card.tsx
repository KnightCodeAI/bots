import type { FeatureCards } from "../../shared/cards.ts";
import { DraftSkillCard } from "./DraftSkillCard.tsx";

export const cards: FeatureCards = {
	"skill-draft": ({ entry, card, actions }) => (
		<DraftSkillCard
			card={card}
			onSave={(draft) => actions.saveSkillDraft(entry.id, draft)}
			onDiscard={() => actions.discardSkillDraft(entry.id)}
			onTest={actions.testSkillDraft}
			onAddToRoutine={actions.addDraftToRoutine}
		/>
	),
};
