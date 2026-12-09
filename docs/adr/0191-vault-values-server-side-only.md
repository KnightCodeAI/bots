# 0191. Vault values are revealed only to server-side tool code, and never to the model

- Status: accepted
- Code: `packages/core/src/vault/items.ts` (`vaultPut`, `vaultReveal`, `vaultEnvironment`, `vaultMaskValues`), `packages/core/src/vault/tools.ts` (`callWithSecret`)

## Context

The vault holds API credentials, website logins and command variables that bots use.

## Decision

Values are sealed with the account's data key and the item id as AAD; the API returns metadata only. A value is read
back only by server-side tool code (injecting a credential, filling a login), and each reveal is recorded with its
purpose; command variables are recorded per reveal, not per command. Saving a name again replaces the item of that kind,
so there are never two same-named credentials to guess between. `call_with_secret` goes only to the credential's own
origin over HTTPS, scrubs the value in plain and encoded forms, and returns status, type and body only, since response
headers carry session cookies the model must not see. Secret parts are masked wherever a bot's text could repeat them.

## Consequences

The model can use credentials without ever holding them.
