# 0021. E2B sandboxes: paused with memory, kept alive by the alarm, removed when they never come up

- Status: accepted
- Code: `packages/adapters/src/providers/computer/e2b/index.ts` (`SANDBOX_TIMEOUT_S`, `RECHECK_MS`, `provision`, `reconnect`, `#ready`)

## Context

E2B pauses a sandbox at a fixed deadline that work inside it does not move. The template's bridge starts when the
template is built, before any sandbox or computer token exists. Every screen and run reconnects first, and each check
costs three round trips. A sandbox that fails to start is still stored and billed.

## Decision

- Sleeping pauses the sandbox with its memory, so a wake resumes every window and process in about a second.
- The deadline (`SANDBOX_TIMEOUT_S`, ten minutes) is only a backstop: the computer's alarm job moves it at least every
  five minutes while the computer is awake, so a computer the object lost track of stops paying within ten minutes.
- The first request after start hands the bridge the computer's token and environment, because the template's bridge
  has none. The bridge's WebSocket is `ws`'s, which can send the tokens as headers.
- A reconnect that found the sandbox running stands for 30 seconds (`RECHECK_MS`).
- A sandbox that never became ready is deleted and forgotten, not kept.

## Consequences

A lost computer costs at most ten minutes. Keeping a failed sandbox would make the next wake resume it as if the
workspace had been restored into it, and keep paying for it. Swapping `ws` for the global WebSocket loses the headers.
