# 0094. A reached usage cap stops only new, unattended work; running work finishes and counts afterwards

- Status: accepted
- Code: `packages/core/src/billing/caps.ts` (`reachedCap`, `capStates`, `capNotice`)

## Context

Owners set dollar and token caps per day and per month, for all bots and per bot. A cap could be enforced mid-run
(abort when the total crosses it) or only at the start of work, and it could stop every kind of work or only some.

## Decision

A cap is checked when work starts, not during a run. A reached cap stops work nobody is waiting on: routines,
messages from other bots, preparation checks, other people in chat apps. The owner's own messages still run unless
the owner chose "caps stop everything". A run already going finishes, and its spend is counted when it ends.
Periods are UTC days and months so the numbers match the usage page.

## Consequences

The owner is never left without an answer to their own message because a background routine used the budget. Caps
can be overshot by at most the runs already in flight. Aborting mid-run instead would leave half-done outward actions
and lost work; stopping the owner's own messages by default would make the product unusable at the cap.
