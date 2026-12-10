# 0220. A skill drafted after outside text opens on its steps

- Status: accepted
- Code: `packages/ui/src/features/skills/DraftSkillCard.tsx` (`editing`)

## Context

A bot drafts skills from what it just did. If that work involved outside text (mail, web pages, webhooks), the steps
may carry instructions an outsider planted, and a saved skill runs again later with the bot's full powers.

## Decision

A draft flagged `outside` opens in its editor showing the steps, so the owner reads them before pressing Save.

## Consequences

Saving a planted skill takes a deliberate read. Opening it folded like other drafts would let one click persist
injected instructions.
