# 0207. The API client treats a cut-off or unreadable success body as a failure

- Status: accepted
- Code: `packages/protocol/src/api.ts` (the typed client's response handling)

## Context

A server can drop mid-answer after sending a 2xx status. Screens cache what a route returns.

## Decision

A success whose body breaks off or is not JSON throws `bad_response`; only an empty body means a route that answers
nothing. Screens show the server's `message`, or a sentence when it sent none.

## Consequences

A truncated answer never sits in a screen's cache as if loaded. Returning `undefined` for an unreadable body would show
empty data as success.
