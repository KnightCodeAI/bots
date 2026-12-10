# 0188. Model provider credentials refresh under a cross-process advisory lock

- Status: accepted
- Code: `packages/core/src/vault/credentials.ts` (`accountCredentials`)

## Context

Provider OAuth refresh tokens rotate, so two refreshes at once log the owner out, and any number of processes may serve
an account.

## Decision

`modify` runs in a transaction holding an advisory lock on the account and provider and re-reads the credential there,
so callers anywhere cause one refresh; the harness re-checks expiry inside `modify`. Callers in one process queue in
memory first, so waiting never holds a pooled connection. Disconnecting a provider is a logged security event.

## Consequences

Concurrent runs share one sign-in safely. Refreshing outside the lock signs the owner out.
