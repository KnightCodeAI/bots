# 0204. A ref run links this checkout's packages into a worktree, and unlinks them before removing it

- Status: accepted
- Code: `apps/evals/src/run.ts` (`checkout`, the `finally` of the campaign runner)

## Context

`refs main my-branch` and `gate --baseline` run another revision's app code with this checkout's scenarios and harness.
`checkout` adds a detached git worktree, copies `apps/evals` in, and links `vendor/knightcode`, every entry of
`node_modules` and the engine workspaces from this checkout as junctions, so no install runs per revision.

## Decision

- The Prisma client is generated inside the worktree's `packages/db`, because the revision's schema may differ from this
  checkout's and the shared `node_modules` would otherwise hand it a client for the wrong schema.
- On cleanup the linked `node_modules` and `vendor/knightcode` are removed first, on their own, and only then is
  `git worktree remove --force` run. On Windows a recursive delete can follow a junction and empty its target, which is
  this checkout's `node_modules` and engine submodule.

## Consequences

Ref runs start in seconds. Skipping the per-revision `prisma generate` gives queries that fail or read the wrong columns
when the schema changed between revisions. Reordering the cleanup, or replacing it with a single recursive removal of
the worktree, can delete the developer's installed packages and engine checkout.
