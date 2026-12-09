# 0126. Vault logins are filled on the server; the model never sees them

- Status: accepted
- Code: `packages/core/src/computers/browser-tools.ts` (`ComputerAccess.fillLogin`, `actOnce`, `originMatches`)

## Context

Bots sign in to sites with the owner's saved logins. Anything in the model's context can leak: into replies, logs,
memory, or to a prompt injection on the page.

## Decision

The model names a vault item and a field; the server reveals the value, checks the page's origin against the item's,
and types it. The filled fields are masked in screenshots and snapshots, and the value never comes back in a result.

## Consequences

The bot cannot read or repeat a password. Passing the value through the model, or dropping the origin check, exposes
the owner's credentials to the model and to the sites it visits.
