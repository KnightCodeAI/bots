# 0135. An unmarked connector tool is a write, and a destructive write always asks

- Status: accepted
- Code: `packages/core/src/connectors/permissions.ts` (`isRead`, `isDestructive`, `permissionFor`), `packages/core/src/connectors/mcp-servers.ts` (tool discovery)

## Context

Each connector has three permission levels (Auto review, Needs approval, Blocked) for reads, for writes and per tool.
The bucket a tool falls in comes from its server's MCP annotations, which servers often leave out. The MCP spec's
default for an unannotated tool is `destructiveHint: true`.

## Decision

A tool is a read only when its server marks it `readOnlyHint: true`; anything else is a write, so an unmarked tool
never slips through as harmless. A write is destructive only on an explicit `destructiveHint: true` or when its name's
first verb is delete, trash, remove and the like (`destroysByName`); the spec's implicit default is ignored, because
it would make every write destructive. A destructive write needs approval even when the app's writes run on their
own; only the tool's own setting overrides that.

## Consequences

New connections start with reads on Auto review and writes on Needs approval. Treating unmarked tools as reads, or
honouring the spec's implicit destructive default, would either let writes run unasked or turn every write into a card.
