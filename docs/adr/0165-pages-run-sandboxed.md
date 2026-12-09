# 0165. A bot's page is HTML that runs in a sandboxed frame with no network

- Status: accepted
- Code: `packages/core/src/pages/pages.ts` (`validateBlocks`, `PageStore`), `packages/core/src/pages/tools.ts` (`withPageImages`)

## Context

Bots build documents and dashboards as pages that the owner and share-link holders open.

## Decision

A page is HTML with its data, run by the client in a sandboxed frame with no network; structured blocks are checked
against the block schema and refused when they carry markup. Pictures from the owner's files are inlined into the HTML,
since a page loads nothing from outside. A bot edits only pages it created; the owner edits any. Every change is a new
version, written with its chat card in one transaction.

## Consequences

A page cannot exfiltrate data or load trackers. Letting pages fetch would turn shared pages into a data leak.
