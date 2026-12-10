# 0177. Missed schedule firings become one catch-up run, and schedules step minute by minute in the zone

- Status: accepted
- Code: `packages/core/src/routines/schedule.ts` (`nextFire`, `missedSince`), `packages/core/src/routines/store.ts` (`recordRun`)

## Context

Schedules are five-field cron expressions in the routine's time zone, fired by the bot's alarm, which can be down for
a while.

## Decision

Firings missed during an outage become one catch-up run that is told it is late. The next firing is found minute by
minute in the zone, so DST is exact: a skipped time fires once just after the jump and a repeated time fires only the
first time, skipping whole days and hours that cannot match.

## Consequences

An outage never floods the owner with runs. Computing in UTC would fire at the wrong local time around DST changes.
