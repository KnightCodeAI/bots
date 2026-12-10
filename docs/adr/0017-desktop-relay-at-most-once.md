# 0017. The desktop relay runs each request at most once

- Status: accepted
- Code: `packages/adapters/src/desktop/relay.ts` (`DesktopRelay.ask`, `hold`, `DesktopGone`)

## Context

The owner's desktop app holds one socket to one API process, but a run on any process may need it. Requests go
through Postgres: a row in `desktop_requests` plus a signal on `desktop:<account>`; the holder of the lease
`desktop:<account>` takes the row (state `taken`, under its fence), runs it on the socket, and streams the answer on
`desktop-reply:<request>` in chunks under the NOTIFY limit. A holder can die mid-request.

## Decision

A request whose holder's lease lapsed is marked failed and never sent again; the asker gets `DesktopGone`. Retrying is
left to the caller, which knows whether repeating is safe.

## Consequences

A command that may already have run on the owner's PC, or a model request that may already be billed, is not repeated
behind the owner's back. Adding an automatic retry to `ask` would run commands twice.
