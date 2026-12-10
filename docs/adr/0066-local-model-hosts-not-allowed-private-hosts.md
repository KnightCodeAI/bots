# 0066. A local model server's host cannot be added to the allowed private hosts

- Status: accepted
- Code: `apps/api/src/routes/settings.ts` (`updateHomeRouting`, `localHosts`)

## Context

Home routing lets the owner allow private addresses that bots' pages may reach. A local model server registered
through the desktop app also has a private address, and that address is reached only as a model endpoint.

## Decision

When home routing is updated, the hosts of the account's local model servers are filtered out of
`allowedPrivateHosts`.

## Consequences

Removing a local model server removes all access to its host. If the owner could also list that host, it would stay
reachable by pages after the server was removed, which opens a path into the owner's network that nobody sees.
