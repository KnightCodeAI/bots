# 0061. Cancelling a plan calls Stripe before it marks the plan as ending

- Status: accepted
- Code: `apps/api/src/routes/billing.ts` (`cancelSubscription`)

## Context

Cancelling a plan has two writes: Stripe's `cancel_at_period_end`, and our `markCancelAtPeriodEnd` row. Either write
can fail.

## Decision

Call Stripe first, then mark the plan locally. If Stripe fails, nothing changes and the owner sees an error.

## Consequences

The app never shows a plan as ending while Stripe will still charge for it. If the order were reversed, a Stripe
failure would leave the owner believing they had cancelled while their card is still charged.
