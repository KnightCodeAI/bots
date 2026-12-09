/// <reference types="vite/client" />
// Picks the component for a card entry. Every card stays answerable while the chat goes on.
import { McpAppFrame } from "../McpAppFrame.tsx";
import { ApprovalCard } from "./ApprovalCard.tsx";
import { CodingCard } from "./CodingCard.tsx";
import { ConnectAppCard } from "./ConnectAppCard.tsx";
import { HelperCard } from "./HelperCard.tsx";
import { QuestionCard } from "./QuestionCard.tsx";
import { RunSetupCard, SecretRequestCard, SettingsChangeCard } from "./SmallCards.tsx";
import { NudgeCard } from "./NudgeCard.tsx";
import { TakeoverCard } from "./TakeoverCard.tsx";
import type { ReactNode } from "react";
import type { CardActions, CardEntry, CardProps, FeatureCards } from "../../../shared/cards.ts";

export type { CardActions } from "../../../shared/cards.ts";

/** The cards other features draw, from their reserved `features/<name>/card.tsx` (see shared/cards.ts). */
const featureCards: FeatureCards = Object.assign(
	{},
	...Object.values(import.meta.glob<{ cards: FeatureCards }>("../../*/card.tsx", { eager: true })).map(
		(module) => module.cards,
	),
);

/** The card for `entry`. */
export function CardView({
	entry,
	actions,
	updatedBelow,
}: {
	entry: CardEntry;
	actions: CardActions;
	updatedBelow?: boolean;
}) {
	const card = entry.card;
	switch (card.type) {
		case "question":
			return <QuestionCard card={card} onAnswer={(value) => actions.answer(entry.id, value)} />;
		case "connect-app":
			return <ConnectAppCard card={card} onConnect={() => actions.connectApp(card.appId)} />;
		case "approval":
			return (
				<ApprovalCard
					approval={card.approval}
					botName={actions.botName(card.approval.botId)}
					onSettings={actions.openApprovalSettings}
					onAnswer={(decision) => actions.answerApproval(card.approval, decision)}
				/>
			);
		case "takeover":
			return (
				<TakeoverCard
					card={card}
					onTakeControl={() => actions.takeControl(entry.id)}
					onOpenComputer={actions.openComputer}
					onAnswer={(answer) => actions.answer(entry.id, answer)}
				/>
			);
		case "coding":
			return <CodingCard card={card} onStop={() => actions.stopCoding(card.runId)} />;
		case "nudge":
			return <NudgeCard card={card} actions={actions.prepared} />;
		case "helper":
			return <HelperCard card={card} />;
		case "settings-change":
			return <SettingsChangeCard card={card} onUndo={() => actions.undoSettings(entry.id)} />;
		case "secret-request":
			return <SecretRequestCard card={card} onAnswer={(answer) => actions.answerSecret(entry.id, answer)} />;
		case "run-setup":
			return <RunSetupCard card={card} onRun={() => actions.runSetup(card.skill)} />;
		case "app-panel":
			return (
				<div className="kb-msg-card" role="group" aria-label={card.title}>
					<section className="kb-msg-card__surface kb-app-panel">
						<McpAppFrame
							title={card.title}
							tool={card.tool}
							{...(card.input !== undefined ? { input: card.input } : {})}
							{...(card.result !== undefined ? { result: card.result } : {})}
							load={() => actions.panelUrl(entry.id)}
							callTool={(name, args) => actions.appAction(entry.id, { name, arguments: args })}
						/>
					</section>
				</div>
			);
		default: {
			const draw = featureCards[card.type] as ((props: CardProps) => ReactNode) | undefined;
			return draw?.({ entry, card, actions, updatedBelow }) ?? null;
		}
	}
}
