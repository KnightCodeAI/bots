# 0098. Auto-Review weighs only the owner's messages from the last two hours

- Status: accepted
- Code: `packages/core/src/bots/bots.ts` (`OWNER_WORDS_WINDOW_MS`, `ownerWords`, `noteOwnerRequest`)

## Context

Auto-Review checks a bot's action against what the owner asked for. The owner's earlier messages give context ("send
it" after a draft), but an old request is not consent for what runs now: "pay the invoice" from three days ago should
not approve a payment today.

## Decision

Besides the latest message, Auto-Review sees at most three earlier owner messages, and only those within two hours of
now (`OWNER_WORDS_WINDOW_MS`). The bot's message the latest one answered is kept, so a bare "yes" means what that
message proposed.

## Consequences

Stale requests cannot authorize new actions. Widening the window, or dropping the time filter, lets an old
instruction approve unrelated work.
