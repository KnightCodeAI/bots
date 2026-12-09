# 0173. A report carried between routines and bots is fenced as outside text

- Status: accepted
- Code: `packages/core/src/routines/chain.ts` (`chainReadBlock`, `handPrompt`, `chainRefusal`)

## Context

Routines can read other routines' reports, run after them, or hand a report to another bot or group chat. A report can
quote anything its run read.

## Decision

Whatever carries a report onward fences it as data, and a handed report reaches the other bot as outside text, never as
the owner's words. Links are checked: only the account's own routines and bots, at most five links, and `after` never
closes a loop.

## Consequences

An injected page cannot jump from one bot to another with the owner's authority through a chain.
