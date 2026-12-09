# 0150. The help tool's documents are bundled as strings

- Status: accepted
- Code: `packages/core/src/help/help-docs.ts` (`HELP_DOCS`), `packages/core/src/help/help-tool.ts`

## Context

The help tool answers questions about the product from the help pages, and core runs under Node, Bun and bundlers.

## Decision

The pages are string constants, not files read at runtime, so every runtime and bundler gets them without file-system
access or loader configuration.

## Consequences

The strings must be updated when `docs/help` changes. Reading the Markdown at runtime would break the bundled server and
the worker.
