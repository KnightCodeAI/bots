# 0003. An app tool's Always-allow rules are read again when it is sent

- Status: accepted
- Code: `packages/adapters/src/bots/connectors.ts` (`connectorAdapter`, `allowed`)

## Context

An `<app>.<tool>` write goes out as `approved` when the owner approved it on a card or an Always-allow rule matches.
Delivery can happen well after the action was queued (backup delivery job, retries of other steps).

Example: the owner adds "Always allow Gmail send", the bot queues a send, the owner removes the rule; the send is
delivered a minute later.

## Decision

`send` reads the account's approval settings at send time and matches the rules then, instead of trusting a decision
captured when the action was queued.

## Consequences

A rule the owner removed stops counting at once. It costs one settings read per send. Caching the rules, or deciding
at queue time, would let a withdrawn permission still send.
