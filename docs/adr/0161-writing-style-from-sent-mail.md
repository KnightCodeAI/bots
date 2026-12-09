# 0161. The owner's writing style is learned from sent mail as style only, and never replaces their own note

- Status: accepted
- Code: `packages/core/src/memory/writing-style.ts` (`styleInput`, `parseStyle`, `learnWritingStyle`)

## Context

Drafts should sound like the owner. Their sent mail holds facts, names and secrets as well as style.

## Decision

When Gmail connects, recent sent mail is read once without quoted replies, forwards, signatures, automated mail or
secrets, and a model writes one paragraph about style only; a paragraph carrying an address, a link or a secret is
refused. It is kept as a shared note labelled as learned from sent email. A note under that name the owner wrote is
never replaced, checked again just before saving since the owner may write one meanwhile.

## Consequences

Every bot gets the style without the mail's content. Keeping excerpts would put the owner's correspondence into every
bot's prompt.
