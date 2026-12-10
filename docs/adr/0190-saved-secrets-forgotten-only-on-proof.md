# 0190. A saved secret is forgotten only when a service proves it wrong or the owner asks

- Status: accepted
- Code: `packages/core/src/vault/secret-failure.ts` (`classifyApiFailure`, `classifyLoginFailure`), `packages/core/src/vault/tools.ts` (`forget_secret`)

## Context

Bots use saved API keys and logins. A failed use may mean the secret is wrong, or only that the service is busy,
blocked by a CAPTCHA, or unhappy about billing.

## Decision

Only a clear authentication failure (a 401, "invalid API key", "wrong password") marks a secret invalid. A rate limit,
network fault, CAPTCHA or "try again later" is transient; anything unclear, such as billing or a locked account, is for
the owner to check. A 403 is decided by its words alone, since it is as often "this key may not do that" as "this key
is wrong". `forget_secret` removes an item only when the owner asked or a service in this run said it is wrong.

## Consequences

A transient failure never costs the owner a credential they must re-enter.
