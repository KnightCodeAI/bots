# 0154. Old messages are shortened by rules, not summarized by a model

- Status: superseded by 0235
- Code: `packages/core/src/memory/context-rules.ts` (`KEEP_RECENT`, `shortenBefore`)

## Context

Long threads outgrow the context window; a summary model call costs the owner tokens every time.

## Decision

Before each request the newest 30 messages go in full and older ones have their text shortened, with no model call, so
a thread reaches a paid summary only when even this does not fit. Only text is shortened: every message, tool call and
tool result stays, keeping call/result pairing and the cached prefix's structure. What was cut stays reachable with
`read_history`.

## Consequences

Most threads never pay for a summary. Dropping messages instead of shortening them breaks tool-call pairing.
