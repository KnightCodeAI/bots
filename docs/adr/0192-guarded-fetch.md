# 0192. Fetches to user- or third-party-chosen URLs check every hop and keep credentials on their origin

- Status: accepted
- Code: `packages/core/src/web/guarded-fetch.ts` (`isPublicHost`, `guardedFetch`, `resolveOverHttps`), `packages/core/src/web/web-tools.ts` (`webFetch`)

## Context

MCP servers, OAuth discovery and token endpoints, and pages a bot fetches are chosen by users and third parties, so a
request can be aimed at internal addresses or redirected there.

## Decision

Every hop, redirects included, is checked before it is made: a host must resolve only to public addresses unless the
user allowed it. Credentials (Authorization, cookies, API key headers) go only to the origin they were issued for; a
redirect to another origin drops them, and a call carrying a vault credential refuses to leave its origin. The policy's
transport closes the gap between the check and the connection (DNS rebinding): the adapters' public-only transport
checks every address the connection itself resolves.

## Consequences

Server-side requests cannot be used to reach private services or leak tokens. Checking only the first URL, or only the
name's spelling, reopens SSRF.
