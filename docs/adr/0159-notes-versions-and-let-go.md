# 0159. Notes carry bot-wide versions and are let go for 30 days before deletion

- Status: accepted
- Code: `packages/core/src/memory/notes.ts` (`NotesStore.write`, `letGo`, `purgeLetGo`)

## Context

Recall must tell a corrected note from the copy already in the prompt, and the owner should be able to undo a bot
forgetting something.

## Decision

Each write bumps the note's version from one counter for the whole bot, so a note deleted and written again never
reuses a version still in a prompt. A note the bot forgets, or consolidation merges, finds contradicted or ended, is let
go: out of the bot's sight for 30 days so the owner can bring it back, then deleted. Secrets never reach a note.

## Consequences

Per-note counters would let a recreated note look already recalled. Deleting at once makes forgetting irreversible.
