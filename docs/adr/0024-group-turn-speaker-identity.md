# 0024. A group turn's prompt pins the speaker, and a leading name label is stripped

- Status: accepted
- Code: `packages/adapters/src/bots/groups.ts` (`groupTurn`)

## Context

A member's turn sees the group transcript as `Name: text` lines. Weaker models read such a transcript as a script to
continue and write lines for other members or the owner, or start with their own label (`First: hi`).

## Decision

The turn's system text names the member, says which lines are its own and which are the owner's, and forbids speaking
for others or starting with a label. A label the model adds anyway is removed from the reply.

## Consequences

Replies stay in one voice. Trimming the prompt sentence as boilerplate brings back members answering for each other;
removing the strip shows "First: First: hi" in the chat.
