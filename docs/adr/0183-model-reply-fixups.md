# 0183. The bot's finished replies are fixed up before the harness classifies them

- Status: accepted
- Code: `packages/core/src/threads/model-reply.ts` (`ASKED_OWNER`, `askedOwner`, `reasoningGuard`)

## Context

Providers return empty or thinking-only replies, duplicate tool-call ids, filtered content, and reasoning that only
the upstream that wrote it can read back; a model router may send the next call to another upstream.

## Decision

An empty reply becomes a retryable error, except right after a card that waits for the owner, where silence is the
answer. Tool calls with an empty or repeated id get their own, since two calls sharing one would share a result slot.
Content filters and region refusals read as what they are and are not retried. When a provider refuses earlier signed
or encrypted reasoning, the reply becomes retryable and, until the run answers, requests leave that reasoning out
(plain reasoning stays).

## Consequences

Runs survive provider quirks without the bot answering with nothing.
