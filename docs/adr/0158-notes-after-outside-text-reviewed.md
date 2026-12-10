# 0158. A note written after outside text waits unless its quote and a narrow review support it

- Status: accepted
- Code: `packages/core/src/memory/note-review.ts` (`quoteFound`, `noteReviewInput`), `packages/core/src/memory/tools.ts` (`NoteCheck`)

## Context

A note outlives its run: later runs read it as their own memory, so text a page or an email planted there would act as
a standing order.

## Decision

A note written while outside text is in play waits for the owner's OK by default. Two checks can let it in at once: a
quote is kept only when the owner really wrote it in a recent message (ignoring case, spacing, quote marks and accents;
fewer than three words support nothing), and a reviewer model, given only the note and the owner's words as JSON blocks
text cannot close, is asked whether the note keeps only what the owner's work needs. An ask, or no answer, leaves it
waiting.

## Consequences

Injected instructions cannot become memory without the owner. Skipping the wait turns one poisoned page into a
permanent instruction.
