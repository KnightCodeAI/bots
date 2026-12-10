# 0136. Superseded and disconnected provider connections are revoked, events first

- Status: accepted
- Code: `packages/core/src/connectors/account.ts` (`disconnectApp`, `revokeLeftovers`, `#revokeSuperseded`, `syncAppTriggers`)

## Context

Each sign-in attempt for a provider app creates a connection at the provider that holds the owner's tokens. Routines
register trigger instances on those connections.

## Decision

- When a sign-in completes, earlier attempts for the app (finished or abandoned) are revoked, so their tokens do not
  linger at the provider.
- On disconnect, the app's trigger instances are removed from the provider first, while the connection they hang on
  still exists, then the connections are revoked. Revokes the provider does not answer stay listed in
  `integration_accounts` and the worker retries them.

## Consequences

Revoking first orphans trigger instances the provider can no longer delete through the connection. Skipping the
superseded revoke leaves live tokens for connections the owner no longer sees.
