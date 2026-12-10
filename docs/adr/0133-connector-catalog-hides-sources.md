# 0133. The connector catalog is one list; where an app comes from stays on the server

- Status: accepted
- Code: `packages/core/src/connectors/catalog.ts` (`CatalogSource`, `mergeCatalog`)

## Context

Apps come from three sources: curated official MCP servers, indexed plugins and Composio. The same app can appear in
several.

## Decision

The catalog merges them, curated before plugins before Composio, keeping each app once by `appKey`. Each entry is
rebuilt from the schema's fields only, so nothing source-specific leaks to the client, and the source with its connect
details stays server-side.

## Consequences

The client never depends on which provider serves an app, so a source can be swapped without a client change.
Spreading a source entry into the response would leak provider details.
