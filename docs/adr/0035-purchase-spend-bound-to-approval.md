# 0035. A purchase is bound to its approval and re-checked when the credential is issued

- Status: accepted
- Code: `packages/adapters/src/bots/payments.ts` (`verifySpend`, `purchaseAdapter`)

## Context

A purchase is approved with the owner's passkey and later delivered by issuing a card credential. Several approvals
can wait at once, and the owner can lower a limit after approving.

## Decision

- The passkey assertion's challenge must be this approval's digest; an assertion for another action is refused before
  any key is looked up, then the signature is verified and the counter moves on.
- At delivery the bot's limits are checked again and the amount is held at the moment the credential is issued. The
  credential is limited to this merchant and amount. Asking twice issues another limited credential, never a charge.

## Consequences

One passkey touch cannot authorize a different purchase, and waiting approvals cannot together spend past a limit.
Checking limits only at approval time would let them.
