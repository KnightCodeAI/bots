# 0052. The current time is a note before the input, not part of the system prompt

- Status: accepted
- Code: `packages/adapters/src/bots/host.ts` (`inputHooks`, `noteCurrentTime`)

## Context

The bot needs the present moment. The system prompt is cached by the model providers; any byte that changes per turn
invalidates the cache for the whole prompt.

## Decision

The current time is submitted as a note just ahead of each input, so the system prompt stays identical across turns.

## Consequences

Prompt caching keeps working. Moving the time into the system prompt would make every request a cache miss and raise
cost and latency on every turn.
