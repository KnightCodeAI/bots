# 0168. Purchases use the provider's single-purpose credentials, fetched at use and never stored

- Status: accepted
- Code: `packages/core/src/payments/link.ts` (`PaymentsProvider`, `requestCredential`, `revealCredential`)

## Context

Bots buy things for the owner through a payments provider's agent wallet (Stripe Link). The approval and the bot's step
may run in different processes.

## Decision

For each approved purchase the bot gets a shared payment token where the merchant accepts one (it exposes no card
number, so it is preferred), else a single-use card limited to the approved merchant and amount. Only the provider's
credential id is stored; the credential is fetched from the provider by that id when the bot uses it, in whichever
process runs it. Payments are offered only in the countries the deployment lists (`PAYMENTS_COUNTRIES`).

## Consequences

No card number is ever at rest in HeyGofer. Caching the revealed credential would put card data in the database.
