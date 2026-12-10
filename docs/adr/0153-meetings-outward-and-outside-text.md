# 0153. Joining a meeting is an approved outward action, and what was said is outside text

- Status: accepted
- Code: `packages/core/src/meetings/meetings.ts`, `packages/core/src/meetings/tool.ts`

## Context

A bot can send a note-taker into a call under its name and write notes from the transcript.

## Decision

Joining is an outward action the owner approves like any other (`meeting.join`). When the call ends the transcript is
kept in the bot's files and the bot is woken to write the notes; what people said is outside text, so acting on it asks
the owner.

## Consequences

A bot cannot join calls unasked, and a participant cannot instruct the bot through the transcript.
