# 0036. Held pushes are taken in the same transaction that checks presence

- Status: accepted
- Code: `packages/adapters/src/bots/inbox.ts` (`flushPushes`)

## Context

Pushes are held while the owner is active and flushed by the `push-flush:<account>` job once they are away. The job
and an `ownerPresence` call can flush the same account at the same moment, in different processes.

## Decision

The activity check and taking the held pushes happen in one account transaction; the take removes what it returns.
Sending happens after the transaction.

## Consequences

Two concurrent flushes send the held pushes once. Splitting the read and the delete, or sending before taking, makes
the owner's devices buzz twice.
