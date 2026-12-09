# 0129. Workspace saves are sealed per computer and the manifest is written last

- Status: accepted
- Code: `packages/core/src/computers/workspace.ts` (`saveWorkspace`, `openWorkspace`), `packages/core/src/vault/archive.ts`

## Context

An account has a shared computer and may have bots with computers of their own. Their saves live in the same object
store under `computers/<account>/`. A save is uploaded as many segments; an upload can die halfway.

## Decision

Each generation is sealed with the account's data key in 64 KiB segments. A bot's own computer uses its own folder and
its own storage id, which is bound into the seal, so its archive never opens as the shared computer's or another
bot's. The manifest is uploaded after every segment: a generation without a manifest never finished and is never read.

## Consequences

A crash mid-save leaves orphan segments but never a readable partial save. Writing the manifest first, or sharing a
storage id between computers, lets a partial or foreign archive be restored into a computer.
