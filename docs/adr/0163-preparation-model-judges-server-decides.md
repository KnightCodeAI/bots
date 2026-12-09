# 0163. In automatic preparation the model judges usefulness; the server decides permission, freshness and delivery

- Status: accepted
- Code: `packages/core/src/nudges/engine.ts` (`nudgeEngine`, `inCheck`, `save`, `needsReview`), `packages/core/src/nudges/instructions.ts`, `packages/core/src/nudges/tools.ts`, `packages/core/src/nudges/settings.ts`

## Context

A bot reads its sources on its own and nudges the owner about prepared work. A model deciding when to interrupt, or
what it may change, would be both expensive and injectable by the records it reads.

## Decision

The observer runs read-only: it reads sources, saves prepared work per matter and may start a task, but changes
nothing. A code-only change check and a small batch check skip the observer when nothing changed; any doubt in the
batch check says look. Only evidence the check read itself may support what it saves, and a check's writes are refused
once it is no longer running or the policy fingerprint (the notification rule and the owner's rules) changed. Delivery
is server rules: a matter nudges once and again only on a material change of condition with changed evidence; snooze,
quiet hours and pause hold it, except a strong, high-impact matter due before quiet hours end. Only a run the owner's
own message started may snooze, close or rate a matter from chat, and the watch rule changes only in the owner's words.

## Consequences

Preparation cannot be talked into acting or nagging by the data it reads. Letting the model pick delivery times, or
accepting evidence from another check, removes those guarantees.
