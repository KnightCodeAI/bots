# 0002. A bot's alarm is armed before its harness resumes

- Status: accepted
- Code: `packages/adapters/src/runs/runner.ts` (`createBotRunner`, the open path)

## Context

When `onWake` is given, the harness arms no timer of its own: the bot's alarm job (and `sleepUntil` while it is open
here) is what wakes it after a sleep or a model retry's backoff. `harness.resume()` can start work at once, and that
work can change the wake or crash the process.

## Decision

Call `onWake(bot, harness.wake())` and await it before `harness.resume()`, as before any call that can start work.
We rejected arming after resume, when the first wake would come from the work itself.

## Consequences

A process that dies right after resuming still leaves an alarm, so recovery picks the bot up. Swapping the two lines
can leave a resumed bot with no alarm; no test covers the ordering.
