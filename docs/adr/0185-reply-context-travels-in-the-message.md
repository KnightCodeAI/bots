# 0185. A reply, quote or attachment list travels inside the user's message as tags

- Status: accepted
- Code: `packages/core/src/threads/reply-context.ts` (`withReplyContext`, `splitReplyContext`, `withAttachments`)

## Context

The model must read what a message replies to or which files came with it, and the chat must show a pill.

## Decision

The context is written as tags ahead of the text in the message itself; the transcript strips them again to show the
pill. Closing tags inside quoted text are escaped so a quote cannot end the tag early.

## Consequences

Nothing else stores reply context. Moving it to a side table would need a join for every transcript read.
