# 0096. Stripe's events alone set the plan status and the account's country, newest event wins

- Status: accepted
- Code: `packages/core/src/billing/webhooks.ts` (`billingChanges`, `BillingChange` "plan" and "country"), `packages/core/src/billing/billing.ts` (`applyBilling`, `BillingState.planAt`, `markCancelAtPeriodEnd`)

## Context

Stripe redelivers webhook events and does not deliver them in order: a `customer.subscription.updated` saying
"active" can arrive after a later one saying "canceled". Separately, the account's country decides whether payments
and bank data are offered, and a country guessed from a request's IP is easy to fake with a VPN.

## Decision

- Each plan change carries the event's own time (`at`). `applyBilling` stores it as `planAt` and ignores any plan
  change older than the stored one, so a late redelivery never overrides a newer state.
- The country comes only from the billing address Stripe reports at checkout (`customer_details.address.country`,
  two letters), never from request headers or IP lookup.
- Cancelling at period end tells Stripe first, then records it locally, so the local state never claims a
  cancellation Stripe did not accept.

## Consequences

Plan state converges regardless of delivery order. Country gating rests on the payment provider's verified data. If
the `at` comparison is removed, a reordered event can flip a lapsed plan back to active; if country is taken from the
request, owners can unlock regions they are not billed in; if the local write happens before the Stripe call, a
failed call leaves the plan shown as ending while Stripe keeps charging.
