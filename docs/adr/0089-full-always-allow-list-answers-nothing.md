# 0089. "Always allow" on a full list answers nothing instead of allowing once

- Status: accepted
- Code: `packages/core/src/approvals/gate.ts` (`answerClientApproval`), `packages/core/src/approvals/settings.ts`
  (`LIST_RULES_MAX`)

## Context

Each list (Always allow, Always ask, Block) keeps at most `LIST_RULES_MAX` rules, since every action a bot takes reads
them. An owner who presses "Always allow" on a card expects two things: this action runs, and the next one like it runs
without a card. When the list is full the rule cannot be saved.

## Decision

On a full Always allow list, "Always allow" answers nothing: the card keeps waiting and the result is `"full"`. Plain
Allow still works, and the owner can remove rules in Settings.

Rejected: allowing the action as if the rule had been kept. The owner would believe future actions are covered, and
the next identical action would surprise them with a card, or they would stop reading cards they think are stale.

## Consequences

The owner learns at once that the rule was not kept. Changing this to "allow anyway" silently drops a rule the owner
thinks exists.
