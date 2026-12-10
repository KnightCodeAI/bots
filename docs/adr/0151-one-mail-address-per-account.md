# 0151. An account has one mail address; a tag routes mail to a bot

- Status: accepted
- Code: `packages/core/src/mail/addresses.ts` (`accountAddress`, `taggedAddress`, `mailOwner`)

## Context

Bots send and receive mail. A mailbox per bot multiplies addresses.

## Decision

The account has one address, its handle at the mail domain. Each bot sends from it under its own display name, and the
tagged form (`handle+bot@domain`) always reaches that bot, so replies to its mail come back to it. `mailOwner` runs in
the system scope, because mail arrives before the account is known.

## Consequences

Renaming a bot changes its tag. Resolving the recipient inside an account scope is impossible, since the account is
what the lookup finds.
