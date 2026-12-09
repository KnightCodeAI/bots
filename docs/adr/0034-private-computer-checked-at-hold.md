# 0034. A bot's own computer refuses other bots at the hold

- Status: accepted
- Code: `packages/adapters/src/bots/computers.ts` (`acquireComputer`)

## Context

The owner can give a bot a computer of its own. Many paths reach a computer: the bot's tools, coding runs, files from
other bots, screens.

## Decision

The ownership check lives in `acquireComputer`, because every use of a computer starts with a hold. A bot that is not
the computer's owner is refused there.

## Consequences

One check covers every path, present and future. Moving it into individual tools leaves any path that forgets it able
to use another bot's private computer.
