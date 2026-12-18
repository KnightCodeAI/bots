# 0018. In Discord, another bot is heard only when it mentions or replies to ours

- Status: accepted
- Code: `packages/adapters/src/providers/messaging/discord/index.ts` (`inbound`)

## Context

A server channel can hold several bots, including another of our own. If each bot answered every other bot's
message, two bots would reply to each other forever, burning model credit.

## Decision

Drop a message from a bot author unless it mentions this app or replies to one of its messages, even in a channel
set to Listen. People are still heard per the channel's setting. We rejected ignoring bots entirely, which would
stop one bot deliberately handing work to another.

## Consequences

Bot-to-bot exchanges happen only when one bot addresses the other. Two bots that keep addressing each other are stopped
after ten messages by ADR 0237.
