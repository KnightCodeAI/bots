# 0211. The cloud signs in to providers itself, never with local tokens

- Status: accepted
- Code: `packages/ui/src/features/settings/ConnectProviders.tsx`

## Context

The owner may already be signed in to an AI provider on this computer (a coding CLI's token). Copying that token
to the cloud would be the quickest way to connect it.

## Decision

Provider sign-ins run in the desktop app, which signs in again for the cloud and never copies local tokens. API keys
are typed in the web app and stored in the vault.

## Consequences

The cloud holds only credentials issued for it, which the owner can revoke separately. Copying local tokens would
move a credential issued for one device to a server without the owner's or provider's consent.
