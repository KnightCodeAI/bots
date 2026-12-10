# 0171. An email routine fires only on mail that passes SPF or DKIM, by default

- Status: accepted
- Code: `packages/core/src/routines/email-trigger.ts` (`authenticated`, `mailEvent`)

## Context

Routines can fire on mail to a bot's address, optionally filtered by sender, and a From header is trivial to forge.

## Decision

By default only mail whose receiving server's Authentication-Results header shows SPF or DKIM passing fires a routine;
an event that cannot be authenticated is marked so. The raw mail comes from the email-ingress forwarder, so headers
are read here.

## Consequences

A sender filter cannot be bypassed by forging From. Trusting From alone would let anyone start the owner's routines.
