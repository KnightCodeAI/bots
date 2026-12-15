# 0198. Each eval attempt runs in its own process

- Status: accepted
- Code: `apps/evals/src/attempt.ts` (`runAttempt`, the `import.meta.main` entry), `apps/evals/src/run.ts` (`attemptOnce`)

## Context

An attempt boots a whole HeyGofer stack (API, database, fake apps, sometimes a Docker computer), drives a live model for
minutes, and can hang on a socket, crash in app code, or overrun its time. A campaign runs many attempts concurrently,
and `refs` runs app code from another git revision.

## Decision

The runner spawns one child process per attempt with a spec file; the child builds the world, plays, grades and writes
its result file. Running attempts as promises in the runner's process was rejected: one crash, unhandled rejection or
leaked handle would take down or stall every attempt in the campaign, and module state from one revision's app code
could not be swapped for another's.

## Consequences

A crash, hang or timeout costs only that attempt, which the runner can kill and retry; `refs` points the child at a
worktree's code. It costs a process start per attempt and makes the spec and result files the only interface. Moving
attempts in-process brings back cross-attempt failures and breaks `refs`.
