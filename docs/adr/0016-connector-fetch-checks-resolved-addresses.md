# 0016. Connector requests check the address each connection actually resolves

- Status: accepted
- Code: `packages/adapters/src/network/public-fetch.ts` (`publicOnlyFetch`, `addressCheckedLookup`)

## Context

The guarded fetch checks that a host resolves to a public address, but a name can answer with a public address at the
check and a private one when the socket opens (DNS rebinding).

## Decision

Every connector request goes through an undici Agent whose `lookup` resolves the name and refuses any private address
at connect time. The name stays in the URL so TLS and SNI see the real host. Hosts listed in `allowPrivate` (a
development emulator) skip the check.

## Consequences

The SSRF guard holds for the connection itself, not only for an earlier lookup. Replacing the transport with the
platform fetch reopens DNS rebinding with no failing test.
