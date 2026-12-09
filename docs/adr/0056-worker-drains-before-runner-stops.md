# 0056. The worker's main owns SIGTERM and SIGINT, not graphile-worker

- Status: accepted
- Code: `packages/adapters/src/providers/jobs/graphile/index.ts` (`startWorker`, `noHandleSignals`),
  `apps/worker/src/main.ts` (`shutdown`)

## Context

graphile-worker installs its own signal handlers by default and stops the runner on SIGTERM. The worker process
also runs bots, whose current step must finish and whose leases must be released before exit.

## Decision

Start the runner with `noHandleSignals: true`. The worker's main handles the signals: it stops taking bots, drains
them (`bots.drain()`), and only then stops the runner. We rejected letting graphile-worker handle signals, which
would stop jobs before the bots finished.

## Consequences

A deploy lets bot steps finish. Removing `noHandleSignals` makes graphile-worker race the drain on every
shutdown; no test covers it.
