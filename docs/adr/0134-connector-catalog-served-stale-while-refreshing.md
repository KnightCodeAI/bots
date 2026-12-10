# 0134. The connector catalog is served stale while it refreshes, and bots read only their apps

- Status: accepted
- Code: `packages/core/src/connectors/account.ts` (`#integrationEntries`, `catalog`, `mcpTools`, `CATALOG_TTL_MS`)

## Context

The provider's catalog plus plugins and servers is over a thousand entries. Every bot asks for its apps while it
opens, so catalog latency is on the path of every run, and the provider can be slow or down.

## Decision

- The provider catalog is one stored copy shared by all processes. A copy older than ten minutes is refreshed behind
  the caller, who gets the stale copy; only when no copy exists does the caller wait. A provider outage leaves the
  catalog working without its apps.
- A bot asking for its few apps (`filter.ids`) gets only those entries, and server state is read once for the whole
  catalog, not per entry.
- An MCP server's tools are listed on first use; after that the known list is used and refreshed behind the bot.

## Consequences

Apps added at the provider can take ten minutes to appear. Awaiting the refresh, or building the full catalog for each
bot, puts a provider round trip and a thousand-entry merge in front of every run.
