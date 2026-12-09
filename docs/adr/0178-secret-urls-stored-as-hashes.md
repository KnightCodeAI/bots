# 0178. Webhook and calendar-feed URLs are shown once and stored only as hashes

- Status: accepted
- Code: `packages/core/src/routines/webhook.ts` (`mintWebhook`, `webhookEvent`), `packages/core/src/routines/feed.ts` (`mintFeed`, `routineFeed`)

## Context

Routines can be fired by a secret webhook URL, and the account's schedule can be subscribed to as a calendar feed.

## Decision

Only the secret's hash is kept; the URL is shown once when minted, and minting again replaces it so a leaked URL is
rotated. The calendar feed names each routine and its bot, never what the routine does, because a calendar service
fetches it from its own servers.

## Consequences

A database leak exposes no working URLs. Storing the secret would let anyone with read access fire routines.
