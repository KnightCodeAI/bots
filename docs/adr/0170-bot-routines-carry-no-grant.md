# 0170. Routines a bot schedules carry no grant, and outside text cannot plant one

- Status: accepted
- Code: `packages/core/src/routines/tool.ts` (`myRoutinesTool`)

## Context

`my_routines` lets a bot schedule its own routines and reminders. A schedule outlives the run that made it.

## Decision

The bot never changes the owner's routines, whose grants were the owner's decision; its own routines carry no grant and
act as an owner-started run would, asking where they must. A run that outside text started or entered may not create
or update a schedule (cancelling stays allowed). A routine running until an outcome is the bot's to finish, which only
stops work.

## Consequences

An email or page cannot install a recurring job. Letting outside-text runs schedule would turn one injection into a
standing one.
