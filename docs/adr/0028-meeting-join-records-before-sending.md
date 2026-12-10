# 0028. meeting.join records the meeting before sending the note-taker

- Status: accepted
- Code: `packages/adapters/src/meetings/index.ts` (`meetingJoinAdapter`)

## Context

`meeting.join` is a reconcilable action: a delivery may be retried after a crash or a lost answer, and `check` decides
whether the earlier attempt landed.

## Decision

`send` records the meeting under the action's id before calling the meeting service, and stores the provider's id on
it once joined. `check` looks the meeting up by the action's id.

## Consequences

A resend finds the earlier attempt instead of sending a second note-taker into the call. Calling the service first
would leave a joined note-taker with no record when the process dies in between.
