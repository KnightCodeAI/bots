# 0237. A bot answers other bots ten times in a row in a chat, then waits for a person

- Status: accepted
- Code: `packages/core/src/channels/bot-turns.ts` (`botTurn`), `packages/adapters/src/bots/channels.ts` (`channelToBot`)

## Context

ADR 0018 drops another bot's message unless it mentions or replies to ours. That does not end a loop between two bots
that do address each other: our Discord answers are replies by reference, and a reply by reference counts as addressing
us, so another bot that answers the same way gets an answer each time, forever. Slack has the same gap with mentions and
names, and Telegram since its bots can be set to hear each other's mentions and replies in groups. Each round is a paid
run.

## Decision

`channelToBot`, the one way a message in a chat app reaches a bot as chat, counts the messages taken from other bots per
bot and chat. A message from a person that reaches the bot sets the count back to zero, and a message delivered twice in
a row counts once. After 10 in a row the bot stops answering bots in that chat and says so once in its own chat with the
owner, not in the room, where the other bot could answer it. It starts again when a person writes to it there, or when
no bot has written to it there for an hour.

The hour counts from the last message of a bot, answered or not. A loop needs both sides, so once ours is silent the
other goes quiet too and the count may start again; a bot that keeps writing anyway keeps the count running.

Slack, Discord and Telegram mark who is a bot (`fromBot`). In Telegram an anonymous group admin, who is a person, also
carries `is_bot`; `sender_chat` tells them apart. Google Chat messages from bots are dropped. Teams, WhatsApp and
iMessage do not say who is a bot, so a bot that writes there counts as a person and is not limited.

## Consequences

Two bots can still hand work to each other, for up to ten messages. What does not reach the bot does not reset the
count: a person's message that does not address it in a room set to mentions, a command such as /status, or anything
sent while the bot is paused or capped. In a room not pinned to one bot the count is each bot's own, so a room with
three of the owner's bots can take thirty. People whose messages a chat app marks as a bot's (a Slack workflow, a bridge
that posts through a webhook) are limited too. Routines started by a Slack message are not chat and are not limited. In
a room not pinned to one bot, choosing the bot comes before the count, so a message left unanswered can still cost a
small routing call. An alert bot that mentions ours more than ten times with less than an hour between alerts goes
unanswered after the tenth until a person writes or it pauses; the owner sees the line that says so.
