// The cards a message can carry, and what they may do. The chat draws its own cards; a card about another feature's
// subject (a page, a routine, a skill draft) is drawn by that feature, from its reserved file
// `features/<name>/card.tsx`, which exports `cards: FeatureCards`. The chat finds those files by that name, so it never
// imports another feature, and adding one is writing that file.
import type { Approval, Card, Entry, PreparedWork, SkillDraft } from "@bots/protocol";
import type { ReactNode } from "react";
import type { ApprovalDecision } from "../client/spend.ts";

export type CardEntry = Extract<Entry, { kind: "card" }>;

/** How the owner answered a secret request (never shown in the chat). */
export type SecretAnswer = { value?: string; username?: string; once?: boolean; savedId?: string; myself?: boolean };

/** What a nudge can do: read its matter and answer it. */
export interface PreparedActions {
	load(id: string): Promise<PreparedWork>;
	control(
		id: string,
		action: "dismiss" | "handled" | "useful" | "not_useful" | "snooze",
		minutes?: number,
	): Promise<PreparedWork>;
}

/** What cards can do; the chat view wires these to the socket and the API. */
export interface CardActions {
	answer: (entryId: string, value: string) => void;
	connectApp: (appId: string) => void;
	answerApproval: (approval: Approval, decision: ApprovalDecision) => Promise<void>;
	/** The display name of the bot with this id (approval cards ask "Allow {name} to ...?"). */
	botName: (botId: string) => string;
	openApprovalSettings: () => void;
	/** Opens the bot's computer in control for takeover card `entryId`; its I'm done answers the card. */
	takeControl: (entryId: string) => void;
	/** Opens the bot's computer to watch (a finished takeover's "Open computer"). */
	openComputer: () => void;
	/** Prepared work behind a nudge: its full result and the owner's answers. */
	prepared: PreparedActions;
	undoSettings: (entryId: string) => void;
	saveSkillDraft: (entryId: string, draft: SkillDraft) => void;
	discardSkillDraft: (entryId: string) => void;
	testSkillDraft: (draft: SkillDraft) => void;
	addDraftToRoutine: (draft: SkillDraft) => void;
	answerSecret: (entryId: string, answer: SecretAnswer | undefined) => void;
	runSetup: (skill: string) => void;
	/** Stops the bot's coding run `runId`. */
	stopCoding: (runId: string) => void;
	/** A `tools/call` from an app panel, for the owner's approval; rejects with the reason it was refused. */
	appAction: (entryId: string, action: { name: string; arguments: Record<string, unknown> }) => Promise<void>;
	/** A fresh address for an app panel, on the sandbox origin. */
	panelUrl: (entryId: string) => Promise<{ url: string }>;
}

/** What a card's drawing gets: its entry, the card, what cards may do, and whether a later card replaces it. */
export type CardProps<T extends Card["type"] = Card["type"]> = {
	entry: CardEntry;
	card: Extract<Card, { type: T }>;
	actions: CardActions;
	updatedBelow?: boolean;
};

/** The export of a feature's `card.tsx`: how it draws the card types it owns. */
export type FeatureCards = { [T in Card["type"]]?: (props: CardProps<T>) => ReactNode };
