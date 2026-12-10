# 0009. A coding run holds its computer for its whole limit and runs detached in its own session

- Status: accepted
- Code: `packages/adapters/src/bots/coding.ts` (`startCoding`, `killCoding`, `checkCoding`)

## Context

A coding run lasts up to two hours (`RUN_LIMIT_MS`) on the bot's computer, longer than the bot's turn and the API
call that starts it. Ordinary holds lapse unless heartbeated, and nothing heartbeats while the bot is idle.

## Decision

- The run takes a hold whose TTL is the run's limit, so nothing renews it; the hold is released when the run ends.
- The bot's alarm is re-armed at start so `checkCoding` fires at the two-hour mark whether or not the bot is working.
- The script starts with `setsid -f`, so it outlives the starting call and the bot's turn, and Stop kills its whole
  process group by the recorded pid.

## Consequences

A run neither dies with the turn nor lets the computer sleep under it, and Stop cleans up every child. Using a normal
hold sleeps the computer mid-run after fifteen minutes; dropping `setsid` makes Stop leave orphaned children and ties
the run to the exec call.
