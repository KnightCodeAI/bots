# 0131. An app's API key is handed to the provider and not kept here

- Status: accepted
- Code: `packages/core/src/connectors/account.ts` (`connectApp`, `addAppAccount`)

## Context

Provider-backed apps connect through the provider's sign-in page, or, for apps the provider runs no sign-in for, with
the owner's API key for the app.

## Decision

Either way the provider holds the credential: the key is passed to the provider when the connection is created and is
not stored in our database or vault. A key given without a provider is refused.

## Consequences

Our database holds no third-party app keys to leak. Storing the key here "for convenience" adds a credential store
we would have to protect and rotate.
