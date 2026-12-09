# 0141. OpenAPI and GraphQL endpoints become servers with read and write tools

- Status: accepted
- Code: `packages/core/src/connectors/openapi.ts`, `packages/core/src/connectors/graphql.ts`, `packages/core/src/connectors/mcp-servers.ts` (`#openApi`, `#graphqlTools`, `readDocument`)

## Context

Owners want APIs that are not MCP servers. Their operations must fit the same permission model as app tools.

## Decision

An OpenAPI 3 document's operations become tools by `operationId`; GET and HEAD are reads, anything else a write that
asks first. Header and cookie parameters are left out: the sign-in is the only header a call sets, and it goes only to
the document's own origin, so an API base elsewhere is never handed the owner's key. YAML documents have aliases
capped, so a small document cannot expand into a huge one. A GraphQL endpoint is read by introspection; Query fields
are reads, Mutation fields writes, and results are a fixed selection of scalar fields two levels deep. Gateways limit
query depth (one public endpoint refuses past 7), so introspection asks with 3 levels, then 2.

## Consequences

Every such tool goes through the same approval gate as app tools. Sending the sign-in across origins or reading
unbounded YAML would leak keys or let a document exhaust the server.
