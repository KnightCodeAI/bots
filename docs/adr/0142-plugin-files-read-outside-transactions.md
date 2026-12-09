# 0142. A plugin's files are fetched before the transaction that stores them

- Status: accepted
- Code: `packages/core/src/connectors/account.ts` (`#addPluginParts`)

## Context

Connecting a plugin reads its command, skill and agent files from its marketplace repository: one HTTP request per
file, up to `PLUGIN_SKILL_FILES_MAX`. Database transactions hold a pooled connection for their whole length.

## Decision

All files are fetched first; the skills and helper presets are then written in one short transaction.

## Consequences

Fetching inside the transaction would hold a pooled connection for many network round trips, and a few plugin
connects at once could exhaust the pool for every other request.
