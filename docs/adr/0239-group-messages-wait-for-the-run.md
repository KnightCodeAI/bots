# 0239. An owner's message in a group waits for the run, and Stop takes the group's lease away

- Status: accepted
- Code: `packages/adapters/src/bots/groups.ts` (`postToGroup`, `answerGroup`, `stopGroup`),
  `packages/core/src/groups/turns.ts` (`ask`, `take`, `requestTurn`), `apps/api/src/sockets/ui-socket.ts`

## Context

One process at a time answers in a group, held by a lease. A message sent meanwhile was confirmed and then dropped,
because its own run could not take the lease. Stop was shown in a group and did nothing. A member whose model failed
left no trace in the chat.

## Decision

- The owner's message is stored first, marked `waiting`, and confirmed only then. Whoever holds the lease takes waiting
  messages before each turn, and looks once more after it lets the lease go, so one that came in between is not missed.
- A message is stored once per request id, since the live connection sends an unconfirmed one again.
- A turn records the last message its member was given (`seen`). The next turn starts after that and not after the
  member's own last message, which can be newer than a question it never saw.
- Stop deletes the lease. The run checks its lease before each turn and every second during one, on whichever process
  it is, and then drops the model call. The group reads as stopped at once.
- A member that could not answer is named in the chat, and the next one goes on.

## Consequences

A run must not write to the group without a lease check before it. A message in a group whose process died waits for the
next message there.
