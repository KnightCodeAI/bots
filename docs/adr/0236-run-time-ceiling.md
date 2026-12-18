# 0236. A run is stopped after four hours of work, even while it makes progress

- Status: accepted
- Code: `packages/adapters/src/bots/stuck.ts` (`RUN_MAX_MS`, `checkStuck`), `packages/core/src/bots/bots.ts`
  (`setBotStatus`, `noteOwnerRequest`, `working_since`), `packages/adapters/src/bots/alongside.ts` (`stopAlongside`)

## Context

The stuck guard stops a run only after 45 minutes without progress, and each model reply counts as progress. A run that
keeps calling tools, retrying a failing step or paging through results without end makes progress forever: nothing
stopped it, and every step costs the owner model tokens. The spend cap stops it only once the month's budget is gone.

## Decision

When a bot starts working, `setBotStatus` records the time as `working_since`. Each message the owner sends while it
works records it again (`noteOwnerRequest`), so the four hours count from the owner's latest word: a long session the
owner keeps steering is not stopped. The worker's stuck check, which already runs for every working bot, stops a run
that has worked for 4 hours, whatever its progress, posts "Stopped: <name> has worked on this for 4 hours. Send a
message to carry on." in the chat and tells the owner. The check runs before the no-progress rules, so a run that has
not reported progress yet is covered too.

"Working" covers every conversation of the bot, including a routine running beside the chat. A stop input therefore
aborts that routine's conversation as well as the main chat. Without this, a looping routine kept the bot working while
each stop hit only the chat. The same holds for the owner's Stop, pausing the bot and stopping a routine run, which
before this left a routine beside the chat running.

## Consequences

A loop the owner does not steer costs at most four hours of steps. A real job longer than four hours stops once and goes
on when the owner sends a message. Bots already working when this ships have no `working_since` and are not stopped by
it until their next run. A routine run longer than four hours also stops, and the owner's reply goes on as an ordinary
turn, without the routine's grant.
