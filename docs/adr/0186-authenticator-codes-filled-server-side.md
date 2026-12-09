# 0186. Authenticator keys are stored as login fields and their codes typed server-side

- Status: accepted
- Code: `packages/core/src/vault/authenticator.ts` (`authenticatorKey`, `authenticatorCode`, `AUTHENTICATOR_FIELD`)

## Context

Sites with two-step checks would otherwise need the owner's phone every time a bot signs in.

## Decision

A login may keep a site's authenticator key (an otpauth:// link, or a base32 setup key in a field named for one, since
a letters-only password can look like a key). Filling that field types the code the key gives now (RFC 6238), so
neither the key nor the code ever reaches the model.

## Consequences

Bots pass two-step checks unattended without seeing secrets.
