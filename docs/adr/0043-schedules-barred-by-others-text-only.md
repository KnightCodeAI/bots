# 0043. Only other people's text bars a bot from planting a schedule

- Status: accepted
- Code: `packages/adapters/src/bots/host.ts` (routines tool `outside`, `OTHERS_KEY` vs `RUN_KEY`)

## Context

A bot can create routines that run later on its own. Two outside marks exist: `RUN_KEY` (any outside text in the run,
including pages the bot read) and `OTHERS_KEY` (text written by other people: an email, a chat app, another bot, an
event).

Example: the owner asks "read this sheet and remind me every Monday about the open items". The bot reads the sheet
(outside text under `RUN_KEY`) and must still be able to schedule the reminder.

## Decision

The routines tool checks `OTHERS_KEY`, not `RUN_KEY` (the owner's decision of 2026-12-06, the same line as for the
computer). A page or sheet the bot read on the owner's request does not bar a schedule; another person's words do.

## Consequences

Ordinary research-then-schedule requests work. Switching to `RUN_KEY` breaks them; switching to no check lets an
email plant a recurring task.
