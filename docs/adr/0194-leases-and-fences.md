# 0194. Single-holder work runs under a fenced lease checked inside every commit

- Status: accepted
- Code: `packages/db/src/leases.ts` (`withLease`, `assertLeaseHeld`, `keepRenewed`), `packages/db/src/harness-storage.ts` (`openHarnessStorage`)

## Context

A bot's run or a computer's start must be done by one process at a time, and a process can pause, lose its network or
die mid-work.

## Decision

The work holds a lease row with an expiry and a fence from one sequence, so a later holder always outranks earlier
ones. The lease is renewed every fifth of its TTL, counted from when the take was sent, and the holder treats it as lost
a renewal interval before the database would, so it stops before another may start. Each storage commit checks the
lease in the same transaction and locks the row until commit, so a process that lost its lease cannot commit late.
Registering and opening the bot's storage need only the account, not the lease. A release that fails leaves the lease
to lapse, which is safe.

## Consequences

Two processes never both write a bot's state. Checking the lease outside the commit's transaction reopens the late-write
race.
