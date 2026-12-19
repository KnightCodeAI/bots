# 0238. A refused call that no button handles is said by the shell

- Status: accepted
- Code: `packages/ui/src/shell/unhandled.ts`, `packages/protocol/src/api.ts` (`call`)

## Context

About 70 buttons and switches call the API without handling a refusal. When one failed, nothing on the screen said so:
a room rule looked saved and was gone on the next load.

## Decision

- One listener for `unhandledrejection` in the shell shows "That did not work" with the server's reason, for an
  `ApiError` only. The same reason is not shown again within 5 seconds.
- A call that never reached the server is an `ApiError` too (`unreachable`), so it has words a person can read.
- A button that can say something more useful catches the refusal itself, and the listener stays silent.
- A call the app makes by itself, not for a click, must catch its refusal; `useResource` and `usePromise` do when the
  call is awaited.

## Consequences

A new button needs no code to report a plain failure. A background call without a catch would show a message nobody
asked for.
