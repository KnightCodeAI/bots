# 0079. The computer's bridge takes its token from the environment or the first request

- Status: accepted
- Code: `apps/computer/bridge/server.ts` (`TOKEN_FILE`, `TOKEN`, the token hand-over in the request handler)

## Context

Every request to the bridge must carry a secret token. Under Docker the API starts the container with
`BRIDGE_TOKEN` set. An E2B template, though, is built and its bridge started before any sandbox exists, so no
per-sandbox token can be baked into its environment.

## Decision

When `BRIDGE_TOKEN` is not set and no token was kept, the first request that offers a token of at least 24
characters sets it; it is written root-only to `/var/lib/kb/token` so a bridge restart on the same disk keeps it.
This is safe only because an E2B sandbox takes traffic from the API alone, which makes that first request. The same
request may hand over `KB_LANGUAGE`, `KB_PROXY` and `TZ` (`BOOT_ENV`), nothing else.

Rejected: a token shared by every sandbox built from the template (one leak opens all computers).

## Consequences

Each computer has its own token without a rebuild. If a computer's bridge were ever reachable by anyone but the API
before the API's first call, that caller would own it; exposing the bridge port publicly breaks this decision.
