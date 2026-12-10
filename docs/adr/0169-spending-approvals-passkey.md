# 0169. Every purchase is confirmed with a passkey whose challenge is the approval's digest

- Status: accepted
- Code: `packages/core/src/payments/spend.ts` (`checkLimits`, `spendCommit`, `spendChallenge`, `challengeMatches`), `packages/core/src/payments/tools.ts` (`buyTool`)

## Context

A bot that can spend must not be able to reuse one confirmation for another purchase, or spend past its limits when
approvals land at once.

## Decision

Purchases above the bot's limits are refused before any card exists; a bot without limits may not buy. Every other
purchase needs a card showing merchant, amount and item, confirmed with the owner's passkey. The WebAuthn challenge is
the approval's digest, which includes a fresh nonce, so an assertion made for anything else is refused; the challenge is
checked before any key is looked up and the signature after. The bot's limits row is locked before checking and holding
the amount, so two processes cannot both spend past a limit.

## Consequences

One passkey touch authorizes exactly one purchase. A shared challenge, or checking limits without the lock, would let
approvals be replayed or limits overrun.
