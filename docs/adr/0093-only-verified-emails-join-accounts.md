# 0093. A new sign-in joins an existing account only by a verified email

- Status: accepted
- Code: `packages/core/src/auth/accounts.ts` (`accountForIdentity`, `linkIdentity`)

## Context

An owner may sign in with GitHub one day and Google the next. Matching identities by email puts both on one account.
But some providers let a user register any address without proving it: an attacker who signs up somewhere with
`victim@example.com` unverified, then signs in here with it, would land in the victim's account.

## Decision

On first sign-in with a new identity, it joins an existing account with the same email only when the provider vouches
that the email is verified (`emailVerified`). An unverified email always makes a new account (or, with sign-ups
closed, is refused with `SignupsClosed` unless it is the owner's verified address). Adding a sign-in with another email
is done explicitly from account settings by the signed-in owner (`linkIdentity`).

Rejected: joining by email regardless of verification (account takeover), and never joining by email (owners end up
with duplicate accounts).

## Consequences

Account takeover through an unverified address is closed. Dropping the `emailVerified` condition, or trusting a
provider's email field that is not verified, reopens it.
