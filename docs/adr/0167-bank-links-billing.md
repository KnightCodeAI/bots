# 0167. Bank links are prepaid monthly per account and removed after seven unpaid days

- Status: accepted
- Code: `packages/core/src/payments/finance.ts` (`linkBank`, `renewBankLinks`, `revokeBanks`)

## Context

Read-only bank data (Plaid) costs a fee per linked account per month, and links hold access tokens.

## Decision

The month's fee for every account a link returns is reserved when it is made; too little balance removes the item at
the provider again. Links renew monthly; one that cannot pay is marked unpaid, the owner is told, and after seven days
it is removed at the provider and here. Access tokens are sealed with the account's data key on their own row. Every
provider call runs outside a transaction. Revoking forgets a token only once the provider confirms, so account deletion
can run again after a failure.

## Consequences

Unpaid links stop costing money, and no token is forgotten while the provider still holds the item.
