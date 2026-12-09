# 0029. Memory's model call runs outside a database transaction

- Status: accepted
- Code: `packages/adapters/src/bots/memory.ts` (`learnFromRun`, `extractAfterRun`)

## Context

After a run, a helper model extracts notes from the transcript. That call takes seconds. Account work runs in scoped
transactions that hold a pooled connection and row locks.

## Decision

The existing notes are read in one short transaction, the helper is called with no transaction open, and the notes it
returns are written in another.

## Consequences

A slow model never holds a connection or a lock. Wrapping the whole step in one `database.account` call would pin a
pool connection per learning bot and block writers to the same rows for the length of a model call.
