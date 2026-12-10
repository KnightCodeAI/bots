# 0049. A security check counts as gone only after two clear looks in a row

- Status: accepted
- Code: `packages/adapters/src/bots/owner-cards.ts` (`watchCheck`, `CHECK_POLL_MS`, `CHECK_WATCH_MS`)

## Context

A takeover for a security check hands the screen back to the bot by itself once the check is gone. A page that swaps
documents (a challenge that reloads, a redirect) can look clear for one poll in the middle of the check.

## Decision

The watcher hands control back only after two consecutive clear looks, polled every 2.5 seconds for up to 20 minutes;
after that the owner's Done is the way.

## Consequences

A momentary blank page does not end the owner's takeover. Reducing it to one look would hand the screen back mid-check.
