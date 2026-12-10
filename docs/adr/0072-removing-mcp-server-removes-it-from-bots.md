# 0072. Removing an MCP server also removes it from every bot that used it

- Status: accepted
- Code: `apps/api/src/routes/connector.ts` (`removeCustomServer`)

## Context

A bot's enabled apps are stored on the bot by app id. An account MCP server's app id comes from its name. If the owner
deletes a server and later adds another server under the same name, the old bot entries would match the new server.

## Decision

Deleting a server strips its app id from every bot of the account, in the same request, and each changed bot rebuilds
its tools.

## Consequences

A re-added server starts with no bot using it, and the owner grants it again. If the cleanup were removed, a new and
possibly different server would silently inherit the old one's bots and their approvals.
