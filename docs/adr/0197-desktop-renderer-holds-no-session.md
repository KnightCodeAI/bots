# 0197. The desktop renderer is untrusted and holds only short-lived tickets

- Status: accepted
- Code: `apps/desktop/src/shared/host-protocol.ts` (`HOST_METHODS`, `Host`), `apps/desktop/src/preload/index.ts`,
  `apps/desktop/src/main/host.ts` (`handleHost`), `apps/desktop/src/main/index.ts` (`fromRenderer`),
  `apps/desktop/src/main/session.ts` (`save`, `ticket`), `apps/desktop/src/renderer/backend.ts` (`realBackend`)

## Context

The desktop window renders the shared web UI, which shows bot output, link previews and other content we do not
control. A script injection there must not be able to steal the account's long-lived session or run arbitrary code
in the main process.

## Decision

- The main process keeps the long-lived session, encrypted with the OS keychain through Electron's `safeStorage`; if
  the keychain is unavailable the session is not stored at all, never in the clear.
- The renderer gets only short-lived, scoped tickets (`socket`, `screen`, `api`) over IPC and talks to the HeyGofer API
  directly with them.
- The preload exposes exactly one function, `window.botsHost.call(method, params)`, for the methods in
  `HOST_METHODS`; no `ipcRenderer`, no Node.
- The main process treats every call as hostile: `handleHost` checks the method name and each parameter again, and
  `fromRenderer` answers only frames from the app's own origin (or the dev server in development).

Rejected: handing the renderer the session token (simpler, but one XSS would leak a lasting credential), and exposing
`ipcRenderer` to the renderer (any channel would be reachable).

## Consequences

A leaked ticket expires quickly and is scoped. Adding a host capability means adding it to `HOST_METHODS` and
validating its parameters in `handleHost`. Passing the session to the renderer, widening the preload, or dropping the
checks in `handleHost` reopens the hole; the e2e test checks the sandbox, but nothing checks the token never reaches
the renderer.
