# 0236. A run is stopped after four hours of work, even while it makes progress

- Status: accepted
- Code: `packages/adapters/src/bots/stuck.ts` (`RUN_MAX_MS`, `checkStuck`), `packages/core/src/bots/bots.ts`
  (`setBotStatus`, `noteOwnerRequest`, `working_since`), `packages/adapters/src/bots/alongside.ts` (`stopAlongside`),
  `packages/adapters/src/bots/nudges.ts` (`stopObserver`)

## Context

The stuck guard stops a run only after 45 minutes without progress, and each model reply counts as progress. A run that
keeps calling tools, retrying a failing step or paging through results without end makes progress forever: nothing
stopped it, and every step costs the owner model tokens. The spend cap stops it only once the month's budget is gone.

## Decision

When a bot starts working, `setBotStatus` records the time as `working_since`, and clears it when the bot has nothing
left to do. A refused model call that waits for its next try reports the bot idle for a moment; the engine gives that
wait a wake time, and the clock keeps running through it, so one 503 does not give a loop another four hours. Each
message the owner sends while the clock runs records it again (`noteOwnerRequest`), so the four hours count from the
owner's latest word: a long session the owner keeps steering is not stopped. Answers to cards (approvals, questions,
takeovers, sign-ins) do not pass through `noteOwnerRequest`; they need none, because a run waiting on the owner ends,
and the answer starts a new run with a new `working_since`. The worker's stuck check, which already runs for every
working bot, stops a run that has worked for 4 hours, whatever its progress, posts "Stopped: <name> has worked on this
for 4 hours. Send a message to carry on." in the chat and tells the owner. The check runs before the no-progress rules,
so a run that has not reported progress yet is covered too.

"Working" covers every conversation of the bot: the main chat, a routine running beside it and an observer check
(`adapters/src/bots/nudges.ts`). A stop input therefore aborts all three. Without this, a looping routine or observer
check kept the bot working while each stop hit only the chat. The same holds for the owner's Stop, pausing the bot and
stopping a routine run, which before this left the other two running. An observer check stopped while it still reads its
sources ends there and starts no conversation. A routine stopped this way is recorded as ended and stopped, not failed,
and its failed tries are forgotten; its row in the chat shows "failed", as chat rows have no stopped state.

## Consequences

A loop the owner does not steer costs at most four hours of steps. A real job longer than four hours stops once and goes
on when the owner sends a message. Bots already working when this ships have no `working_since` and are not stopped by
it until their next run. A routine run longer than four hours also stops, and the owner's reply goes on as an ordinary
turn, without the routine's grant.

The clock is the bot's, not one run's: a routine that starts beside 3 hours and 55 minutes of other work is stopped with
it after five minutes, and messages queued for the bot at that moment are dropped with the run. A stopped observer check
may come back: the matters it was working on are due again a minute later and a new check gets a new four hours, so what
bounds observer checks over a day is their monthly allowance.
