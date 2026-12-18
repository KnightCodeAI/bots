# 0237. A bot answers other bots ten times in a row in a chat, then waits for a person

- Status: accepted
- Code: `packages/core/src/channels/bot-turns.ts` (`botTurn`), `packages/adapters/src/bots/channels.ts` (`channelToBot`)

## Context

ADR 0018 drops another bot's message unless it mentions or replies to ours. That does not end a loop between two bots
that do address each other: our Discord answers are replies by reference, and a reply by reference counts as addressing
us, so another bot that answers the same way gets an answer each time, forever. Slack has the same gap with mentions and
names. Each round is a paid run.

## Decision

`channelToBot`, the one way in for every chat app, counts the messages taken from other bots per bot and chat. A message
from a person sets the count back to zero. After 10 in a row the bot stops answering bots in that chat and says so once
in its own chat with the owner, not in the room, where the other bot could answer it. It starts again when a person
writes to it there, or when no bot has written to it there for an hour.

The hour counts from the last message of a bot, answered or not. A loop needs both sides, so once ours is silent the
other goes quiet too and the count may start again; a bot that keeps writing anyway keeps the count running.

Slack and Discord mark who is a bot (`fromBot`). Google Chat messages from bots are dropped, and Teams and Telegram do
not deliver them. Telegram's `is_bot` is not used: an anonymous group admin, who is a person, carries it.

## Consequences

Two bots can still hand work to each other, for up to ten messages. An alert bot that mentions ours more than ten times
with less than an hour between alerts goes unanswered after the tenth until a person writes or it pauses; the owner sees
the line that says so.
