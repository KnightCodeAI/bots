# 0189. Provider sign-ins hand over tokens server-side, never through a browser

- Status: accepted
- Code: `packages/core/src/vault/sign-in.ts`, `packages/core/src/vault/enrollment.ts` (`beginEnrollment`, `spendEnrollment`)

## Context

Owners connect model providers by signing in, on the website or in the desktop app.

## Decision

A website sign-in runs in the process that started it while the page polls, and writes straight to the account's
credentials; only flows without a local callback (a device code, or a pasted code) run there. The desktop app runs a
fresh sign-in and hands the result over with a one-time enrollment token: ten minutes, one provider, used once.

## Consequences

No token passes through a browser or another computer.
