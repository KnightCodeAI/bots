# 0140. Remote MCP uses Streamable HTTP, falls back to HTTP+SSE, and retries a connection that never opened

- Status: accepted
- Code: `packages/core/src/connectors/mcp.ts` (`connectMcp`, `isSseAddress`, `refusesStreamableHttp`, `neverConnected`, `onceMore`)

## Context

Servers speak Streamable HTTP or the older HTTP+SSE transport, and networks drop some new connections.

## Decision

An address ending in `/sse` goes straight to the old transport; any other falls back to it when the Streamable HTTP
start is refused as unknown (400, 404 or 405). No standing GET stream is opened, since bots only call tools and a
standing stream would hold the object open. A connection that never opened is tried once more, since nothing reached
the server; a reset after the request went out, an HTTP status or a timeout is thrown as is, so a call is never sent
twice.

## Consequences

Old servers keep working and flaky networks do not mark servers down. Retrying after the request went out would
repeat writes.
