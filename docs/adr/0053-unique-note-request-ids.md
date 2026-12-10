# 0053. A note to a bot carries a request id unique per answer

- Status: accepted
- Code: `packages/adapters/src/bots/bot-computer.ts` (`computerUseAdapter`)

## Context

`tellBot` hands a bot a note that starts it again or waits behind its run. A bot admits each request id once, so a
repeated id is dropped silently.

## Decision

The `computer.use` adapter sends `COMPUTER_ALLOWED_NOTE` with `computer-allowed:${action.id}`, one id per approval.
A fixed id was rejected: it would wake the bot only on the first approval.

## Consequences

Every allowed `computer.use` wakes the bot. Replacing the id with a constant breaks the second and later approvals
without any error.
