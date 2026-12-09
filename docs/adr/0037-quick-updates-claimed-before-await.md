# 0037. Quick updates are claimed for a message before anything is awaited

- Status: accepted
- Code: `packages/adapters/src/bots/host.ts` (`startQuickUpdates`, `Hosted.updatesFor`)

## Context

Quick updates send an acknowledgement in the bot's name when the owner's new message starts work. Two wakes close
together, or a run sent on again for the same message, both reach `startQuickUpdates`.

## Decision

`entry.updatesFor` is checked and set synchronously, before the first `await`. The second caller sees the claim and
returns.

## Consequences

The chat hears one ack per message. Moving the claim after any awaited read lets both callers pass the check and the
owner gets two acks.
