# 0143. The plugin index records plugins but never runs their code on the server

- Status: accepted
- Code: `packages/core/src/connectors/plugin-index.ts` (`indexPlugins`, `indexMarketplace`, `partsOf`, `safePath`)

## Context

A daily worker job indexes the official plugin marketplaces so their MCP servers and skills appear in the catalog.

## Decision

The marketplaces are read over HTTPS without git, with the CLI's trust checks: safe names, no paths leaving the
marketplace, HTTPS servers only, bounded sizes and counts. Only plugins inside the marketplace repository are indexed,
since a source elsewhere would need a clone. Hooks, local commands and skill scripts are recorded, never executed; a
plugin's files are read only when a user connects it, and a skill's scripts reach a bot only as data it may run on its
own computer under the owner's rules. A marketplace that fails keeps its previous index.

## Consequences

Nothing from a third-party plugin runs on the server. Executing hooks or cloning external sources would make the index
job a code-execution path.
