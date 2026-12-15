# Payments (parked)

Taken out on 2026-12-10 to keep HeyGofer small while the core features are made solid. The code is in git history:
restore from commit `5dbfc929` (the last `main` that had it).

What stays:

- Billing (plan, top-ups, the Stripe webhook) is separate and unchanged.
- The purchase guard on the bot's computer still makes it ask before the last step of any checkout on a website
  (`packages/core/src/computers/purchase-guard.ts`).
- Passkey checks moved to `packages/core/src/auth/passkey-challenge.ts` and `packages/adapters/src/bots/passkey-check.ts`,
  because exporting an account uses them too.

## What it did

Two parts, both shown under Settings, Payments.

- **Buying.** In the countries in `PAYMENTS_COUNTRIES`, a bot could buy something for the owner with the `buy` tool.
  The owner linked a wallet (a Stripe customer) and set a limit per purchase and per month for each bot. Every purchase
  asked first and was approved with the owner's passkey, over that exact merchant, item and amount. Stripe then issued
  a single-use card or shared payment token limited to that purchase. On a checkout page the bot put it in with
  `fill_card`, which typed it into the page without the bot ever seeing the number.
- **Bank data.** The owner linked bank, card, loan and brokerage accounts through Plaid. The bot read balances with the
  read-only `bank_accounts` tool. A bank link had a monthly fee from the credit balance, renewed by the `bank-renewal`
  job.

Neither part was live. Stripe's agent payments access (shared payment tokens and single-use cards) was never granted,
so purchases were refused. The Plaid production account was never opened.

## Where it lived

| Part | Path at `5dbfc929` |
| --- | --- |
| Limits, the wallet, purchases, bank links | `packages/core/src/payments/` |
| `buy`, `fill_card`, `bank_accounts` tools | `packages/core/src/payments/tools.ts` |
| Purchase adapter, card reveal, passkey check, bank renewal | `packages/adapters/src/bots/payments.ts` |
| Stripe wallet and card provider, test-mode payments | `packages/adapters/src/providers/payment-wallet/stripe/index.ts` |
| Plaid client | `packages/adapters/src/providers/finance/plaid/index.ts` |
| Routes (`/api/settings/payments*`, `/api/finance*`) | `apps/api/src/routes/billing.ts` |
| Settings page | `packages/ui/src/features/settings/Payments.tsx`, `Finance.tsx` |
| `bank-renewal` job | `apps/worker/src/jobs.ts`, `packages/ports/src/jobs.ts` |
| Tests | `apps/api/test/payments.test.ts`, the purchase test in `apps/web/e2e/stop-conditions.e2e.ts` |
| Help page | `docs/help/payments.md` |

Tables stay (`spend_limits`, `purchases`, `bank_links` from migration `0015_billing`). Deleting an account still
deletes the saved wallet customer at Stripe, as before. An approval for a purchase still waiting from before is now
refused when answered.

## Before bringing it back

- Get Stripe's agent payments access and open the Plaid production account. Until then the feature can only be shown
  in test mode.
- Decide whether buying belongs in HeyGofer or stays with the purchase guard (the bot asks, the owner pays).
