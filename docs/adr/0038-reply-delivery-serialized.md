# 0038. End-of-work delivery runs one pass at a time per bot

- Status: accepted
- Code: `packages/adapters/src/bots/host.ts` (`delivering`, the `onWake` end-of-work chain)

## Context

When a bot's work ends, the holder sends answers to chat apps, falls back to a backup model, runs the finish check,
pushes to the owner, returns results to other bots and learns. Work can end several times in quick succession (a run
sent on, a wake while delivering).

## Decision

Each pass chains onto the previous pass for the same bot through the `delivering` map, so passes never overlap.

## Consequences

Each answer is sent once. Running passes concurrently lets two passes read the same undelivered reply and send it to
the chat app twice.
