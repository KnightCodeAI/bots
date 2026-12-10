# 0156. The memory index renders last, after the stable instructions

- Status: accepted
- Code: `packages/core/src/memory/index-file.ts` (`INDEX_MAX_LINES`, `SHARED_MAX_NOTES`, `sharedText`)

## Context

Every request carries the notes index and open work, which change often; the instructions before them rarely do, and
providers cache the prompt's prefix.

## Decision

The index (one line per note, never its content, then open work) is the last prompt section, so a memory change leaves
the provider's cached prefix intact. It is bounded at 200 lines and 50 shared notes so memory cannot crowd the prompt.

## Consequences

Memory edits cost no cache misses on the instructions. Moving memory above stable sections makes every note edit
re-bill the whole prefix.
