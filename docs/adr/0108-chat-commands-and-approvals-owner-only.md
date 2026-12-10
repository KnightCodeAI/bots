# 0108. Chat commands and approval replies count only from the owner; a yes must be the whole message

- Status: accepted
- Code: `packages/core/src/channels/commands.ts` (`PRIVATE_COMMANDS`, `PRIVATE_IN_ROOM`, `approvalReply`, `YES`, `NO`)

## Context

From a chat app the owner can send /status, /stop, /pause, /resume, /usage, /memory and /help, and answer an
approval with a reply. Rooms are read by other people, and a sentence that starts with "yes" can carry a condition.

## Decision

- Only the owner's own messages count as commands or approvals: never mail, never other people in a room.
- /usage and /memory are answered only in a direct chat; in a room the bot says so instead.
- An approval needs a whole-message yes in one of the supported languages ("Vas-y.", "yes"): "Yes, if it is under
  50" is not a yes. A no may also lead a longer message ("No, don't send it"), because misreading a no only leaves the
  action undone.

## Consequences

A conditional answer never approves an action unconditionally, and room members cannot see the owner's spend or
memory. Matching yes as a prefix would approve actions the owner limited; answering private commands in rooms leaks
them.
