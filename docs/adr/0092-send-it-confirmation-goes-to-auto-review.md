# 0092. "Send it" from the owner lets Auto-Review decide a send even after outside text

- Status: accepted (owner's decision, 2026-11-30)
- Code: `packages/core/src/approvals/policy.ts` (`PolicyInput.confirmed`, `SEND_IT`, `sendConfirmed`, `decideWhy`),
  `packages/core/src/approvals/gate.ts` (`gate`)

## Context

A run that outside text entered acts only within its routine's grant and asks the owner otherwise. A common flow: the
bot reads an email, drafts a reply, and asks "Shall I send this?"; the owner answers "send it". Under the outside-text
rule that answer still produced a card, so the owner confirmed the same send twice.

## Decision

When the bot's mode is Auto and the owner's latest message is a short, plain confirmation of what the bot's message
proposed ("send it", "yes, send the email now please"; at most 80 characters, matched by `SEND_IT`, and only in reply
to a bot message), the action is marked `confirmed`: outside text no longer forces a card, and Auto-Review checks that
the send is what was proposed. Anything longer or different keeps the outside-text rule.

Rejected: always asking after outside text (double confirmation), and treating any owner message as confirmation (an
instruction slipped into a longer message, or a different request, would release the send).

## Consequences

One confirmation for the common case. The check still runs through the reviewer, so a send that differs from the
proposal asks. Widening `SEND_IT`, dropping the "answered a bot message" condition or applying it outside Auto mode
would let outside text act on a vague owner message. `packages/core/test/review.test.ts` lists accepted and refused
phrasings.
