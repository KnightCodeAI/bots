# 0176. What a routine run is told, and why

- Status: accepted
- Code: `packages/core/src/routines/fire.ts` (`routineInput`)

## Context

A routine run is a model turn nobody watches; models behave differently there than in chat.

## Decision

The input says the routine is "running now", since a reminder's text otherwise reads as a request to schedule it
again. "Message me" is mapped to the run's reply, since a model otherwise emails the owner at an address it lacks. A
scheduled or triggered run is told to work without questions and end with a report that stands on its own (a Test run
has the owner watching). The last check is read from the routine, not the chat, because a cleared or compacted chat
lost it. A schedule ending before its next firing tells the run it is the last. The run names itself with `set_status`,
placed after any event so the chat still shows the event.

## Consequences

Each line fixes an observed model failure; removing one brings that failure back.
