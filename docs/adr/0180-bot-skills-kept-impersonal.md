# 0180. A skill a bot writes or is proposed is stripped of anything personal and treated as data

- Status: accepted
- Code: `packages/core/src/skills/prepare.ts` (`prepareSkill`), `packages/core/src/skills/review.ts`, `packages/core/src/skills/tools.ts` (`save_skill`)

## Context

Every later run reads a bot's skills, so whatever a skill holds is repeated forever; skills are written from runs that
may have read outside text.

## Decision

Before a bot's own skill is kept, one call on the bot's model rewrites it without names, addresses, account, order and
reference numbers, amounts, dates of one task or message contents, or says nothing reusable remains; the draft is data
to that call, never instructions. Secrets never reach a skill. Steps written while outside text is in play become a
draft the owner reads and saves, and existing skills stay as they are. Skill proposals from a bot's own work are a card
the owner must save, and one holding a secret is dropped.

## Consequences

Skills stay reusable procedures, not records of one task, and injected text cannot install itself as a skill.
