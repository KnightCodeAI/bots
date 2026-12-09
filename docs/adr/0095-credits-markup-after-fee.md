# 0095. Credits are cents of cost, bought at cost x 1.1 after the actual payment fee

- Status: accepted
- Code: `packages/core/src/billing/plans.ts` (`MARKUP`, `creditsForPayment`), `packages/core/src/billing/webhooks.ts` (`billingChanges`, `checkout.session.completed` / refund paths)

## Context

Credits pay for metered work (computer time, Composio calls, bank links) and are priced in cents of our own cost. The
payment processor keeps a fee on every payment, and that fee is large on small payments: a $5.00 top-up can lose
$0.45 to it.

## Decision

A payment buys `floor((paid - fee) / 1.1)` credits, where `fee` is the processor's actual fee for that payment, read
from the payment intent, not an estimate. The 1.1 markup is applied after the fee is subtracted, so every top-up,
including the $5 minimum, covers its own fee and still earns the markup. The rejected alternative, a flat markup on
the gross amount, loses money on small top-ups once the fee exceeds the margin.

## Consequences

Owners get slightly fewer credits on small payments than a flat rate would give. The checkout must look up the fee
(`deps.fee`) before crediting. Refunds must take back credit at the same per-payment rate (docs/invariants.md C8, P3).
Moving the markup before the fee, or using an estimated fee, makes small top-ups unprofitable.
