# 0044. Website sign-in states are saved in order, and before the page sees them

- Status: accepted
- Code: `packages/adapters/src/vault/sign-ins.ts` (`webSignIns().begin`)

## Context

A provider sign-in runs in the replica the page's begin reached, while the page polls any replica. Each state
change is written to `sign_in_attempts`. Saves are async: if two run at once, "waiting for code" could land after
"connected", and a poll would show a finished sign-in as waiting.

## Decision

Chain every save onto one promise (`saving = saving.then(...)`) so states are written in the order they happened,
and await that chain before `begin` returns the first state, so the row is at least as new as what the page was
shown. We rejected writing each state independently.

## Consequences

Any replica's poll shows a state no older than the page already has. Writing states in parallel or returning
before `await saving` lets polls go backwards.
