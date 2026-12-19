# 0094. A reached usage cap stops only new, unattended work; running work finishes and counts afterwards

- Status: accepted
- Code: `packages/core/src/billing/caps.ts` (`reachedCap`, `capStates`, `capNotice`),
  `packages/adapters/src/bots/counted-models.ts` (`counted`)

## Context

Owners set dollar and token caps per day and per month, for all bots and per bot. A cap could be enforced mid-run
(abort when the total crosses it) or only at the start of work, and it could stop every kind of work or only some.

## Decision

A cap is checked when work starts, not during a run. A reached cap stops work nobody is waiting on: routines,
messages from other bots, preparation checks, other people in chat apps. The owner's own messages still run unless
the owner chose "caps stop everything". A run already going finishes, and its replies are counted when it ends.
Periods are UTC days and months so the numbers match the usage page.

Every language or image model call made for a bot counts: its runs, its answers in a group chat, and the calls around
them (reviewing an action, recalling and writing memory, choosing who answers, quick updates, shortening a long chat,
making an image). The calls around a run are marked `helper`: their cost and tokens count, and they are not runs.
`countedModels` saves each one as it ends; code that calls a model for a bot uses it, not `accountModels`. A routine is
charged for its own replies, and one that runs in the chat for the calls around its run too. For a routine beside the
chat, those calls and its helpers' replies are charged to what runs in the chat. Other work (a group chat, routing,
preparation, what the bot learns after a run) is not charged to it.

Not counted: speech and transcription, whose services report no price; a reply stopped halfway; the replies of a run
that a restart cut off; and trying out a provider's key, which is nobody's work.

## Consequences

The owner is never left without an answer to their own message because a background routine used the budget. Caps
can be overshot by at most the runs already in flight. Aborting mid-run instead would leave half-done outward actions
and lost work; stopping the owner's own messages by default would make the product unusable at the cap.
