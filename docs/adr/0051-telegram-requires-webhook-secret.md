# 0051. Telegram is on only with both the bot token and the webhook secret

- Status: accepted
- Code: `packages/adapters/src/channels/settings.ts` (`channelSettingsFrom`)

## Context

Telegram's webhook endpoint is public. Without a secret checked on each delivery, anyone could post forged updates.

## Decision

Telegram is configured only when both `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` are set; a token alone
leaves Telegram off.

## Consequences

A half-configured deployment has no Telegram rather than an unauthenticated webhook. Enabling it on the token alone
would accept anyone's updates.
