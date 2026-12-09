# 0106. A request refused for the balance is retried once at 90% of what the balance affords

- Status: accepted
- Code: `packages/core/src/bots/affordable.ts` (`affordableTokens`, `retried`, `affordable`), `packages/core/src/bots/models.ts` (`accountModels`)

## Context

Requests ask the model for as much output as it may write. Some providers refuse a request whose maximum output the
owner's balance cannot cover, with a message like "This request requires more credits, or fewer max_tokens ... can
only afford 106478". Asking for a small max_tokens on every request would avoid the refusal but cut long answers
short even when the balance is ample.

## Decision

Keep asking for the full output. When the provider refuses for the balance, parse the affordable figure and send the
same request once more asking for 90% of it: prices round and the input is charged too, so the exact figure can be
refused again. Below 256 tokens the reply would be too short to be useful, so no retry. Stream events are held until
the request is known not to be refused, and only a refusal before any reply output is retried, so the reader never
sees a duplicated or restarted reply.

## Consequences

A low balance still gets answers; a healthy balance keeps full-length outputs. A refusal costs one extra round trip.
Retrying after output started would show the reader two partial replies; retrying at 100% of the figure tends to be
refused again.
