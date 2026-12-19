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

A due firing that may not run (the plan has lapsed, the bot is paused or archived, a usage cap is reached, it ran too
often in the last minute) moves to the next time all the same. The bot's alarm is set to the earliest due time, so one
left in the past sets the alarm to now, again and again, and reads a watched page each time.

## Consequences

An outage never floods the owner with runs. Computing in UTC would fire at the wrong local time around DST changes.
