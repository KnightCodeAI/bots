# 0160. Recall adds relevant notes per turn, and the owner's standing rules ride with every message

- Status: accepted
- Code: `packages/core/src/memory/recall.ts` (`notesInPrompt`, `standingRules`), `packages/core/src/memory/memory.ts` (`recallNotes`)

## Context

Notes must reach the model when relevant without a model call every turn, and preferences stated long ago stop being
followed.

## Decision

Before each turn up to five relevant notes join the transcript as a recall entry, skipped only while their current
version is already in the active context, so a compacted or corrected note is eligible again. The helper model is
skipped when every candidate fits or there is none, since it costs tokens each turn. The owner's standing rules
(preferences in their own quoted words, not from outside text) ride with every message they send, at most eight.

## Consequences

Recall stays cheap and corrected notes reappear. Leaving preferences only far up the conversation lets them fade after
a few turns.
