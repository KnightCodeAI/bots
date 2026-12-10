# 0184. Quick updates are written by the app, not by the working bot

- Status: accepted
- Code: `packages/core/src/threads/quick-updates.ts` (`dueBeat`, `beatPrompt`, `cleanBeat`)

## Context

Owners want an acknowledgement and progress while a bot works; asking the working model to pace itself is unreliable.

## Decision

The app keeps the rhythm: an ack a few seconds after a request for real work, a second message past fifteen seconds,
and a milestone after a quiet minute. A small model writes each in the bot's voice from the request and the steps so
far; the bot's own run never sees them, and a beat is dropped the moment the bot speaks itself.

## Consequences

Progress is predictable and does not disturb the run's context.
