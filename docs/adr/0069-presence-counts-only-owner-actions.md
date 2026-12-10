# 0069. Presence counts only frames the owner caused

- Status: accepted
- Code: `apps/api/src/sockets/ui-socket.ts` (`uiSocket`, `byOwner`, `PRESENCE_EVERY_MS`)

## Context

Push notifications wait while the owner is present in the app. Presence is recorded from UI socket frames. An open app
in a background tab still sends frames: it re-subscribes with `since` after a dropped connection, and it unsubscribes
when a chat closes.

## Decision

Only frames that the owner caused count as presence. A `subscribe` that carries `since` (a resume) and an
`unsubscribe` do not count. Presence is written at most every 15 s per socket.

## Consequences

An idle app left open does not hold back every push. If resumes counted, a laptop that reconnects on its own would
mark the owner present forever and they would never be notified.
