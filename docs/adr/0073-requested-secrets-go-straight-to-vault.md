# 0073. A secret the bot requests goes straight to the vault, and the bot never hears the value

- Status: accepted
- Code: `apps/api/src/routes/thread.ts` (secret card answer handler, `forTask`, `cardAnswerNote`)

## Context

A bot asks the owner for a secret (an API key, a login, a one-time code) through a card. The answer passes through
the API route, the card row and the note that tells the bot to continue.

## Decision

The value is sealed in the vault as soon as it arrives and is never written to the card or the thread. A value marked
for one task, and every one-time code, is deleted when the task ends. A login is stored as named fields (username and
password). The bot gets a note that the secret was added or declined, never the value. It uses the vault item by
reference.

## Consequences

Secrets stay out of transcripts, model context and exports. Writing the value into the card, or into the note sent to
the bot, would leak it into the model's context and into every export, and no type would catch that.
