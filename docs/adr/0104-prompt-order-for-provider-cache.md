# 0104. Prompt sections are ordered from most to least stable, and the current time is a separate entry

- Status: accepted
- Code: `packages/core/src/bots/agent.ts` (`botExtension` sections: bot, talk, apps, skills, team, shared, memory), `packages/core/src/bots/current-time.ts` (`TIME_ENTRY`, `noteCurrentTime`, `currentTimeText`)

## Context

Providers cache the longest unchanged prefix of a request; anything that changes invalidates everything after it.
Models have no clock and guess "now" from training data or times quoted in the chat, so they need the current time
on every input, and that changes every minute.

## Decision

The system prompt runs from the most stable section to the least: the owner's instructions first, then the talking
style, apps, skills, the team (changes when a bot is added or renamed), the shared notes (changes when the owner
shares or removes one), and the bot's own memory last because it changes most. The current time is not in the
system prompt: it is written as its own conversation entry (`bots.time`) just before each input, hidden from the
chat. It leads with the owner's wall-clock time when their zone is known, and after a pause it says when the last
message came, so the bot does not mistake its own earlier "it's Wednesday night" for an error.

## Consequences

Most of each request hits the provider cache, which cuts cost and latency. Moving memory or the time into an early
section, or reordering sections, silently turns cached tokens into full-price tokens on every request.
