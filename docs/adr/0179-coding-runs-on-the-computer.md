# 0179. A coding run carries a run-scoped token, and refresh tokens never leave the server

- Status: accepted
- Code: `packages/core/src/runs/run-script.ts` (`RUN_SCRIPT`, `CLOUD_AUTH_EXTENSION`), `packages/core/src/runs/run-token.ts`, `packages/core/src/runs/coding.ts` (`codingCredential`), `packages/core/src/runs/coding-runs.ts` (`moveCodingRun`)

## Context

A coding run executes KnightCode headless on the bot's computer, using the owner's provider subscription and a GitHub
token, and may run for up to two hours while many runs share one sign-in.

## Decision

The run gets every input through its environment; nothing secret is written into the repository, the clone uses a
token limited to the repository, and the token file is removed at the end. A CLI extension re-registers each provider
so refreshing asks HeyGofer for a fresh access token instead of using a refresh token, which never leaves the server; the
server refreshes under the credential store's lock and hands out a credential with at least ten minutes left. The run
token is signed and stateless, scoped to its providers and run, and the host also checks the run is still going, so a
finished run's token is useless at once. A finished run never moves again: the move is one conditional update.

## Consequences

A compromised computer holds only short-lived, run-scoped credentials. Shipping the refresh token would let one run
keep the owner's subscription.
