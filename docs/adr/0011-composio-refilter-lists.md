# 0011. Composio lists are filtered again on our side

- Status: accepted
- Code: `packages/adapters/src/providers/integration/composio/index.ts` (`connect`, `triggerTypes`, `triggerInstances`)

## Context

Composio's list endpoints take filters (`toolkit_slug`, `user_id`), but Composio has ignored an unknown filter and
returned everything. That happened live: connecting GitHub picked another toolkit's auth config and opened Gmail's
consent screen.

## Decision

Re-check every filtered list locally: auth configs by their toolkit slug, trigger types by the toolkit's prefix, and
trigger instances by `user_id`. The last is a security property: an ignored owner filter would hand over, and later
delete, every account's trigger instances.

## Consequences

A Composio filter regression cannot cross toolkits or accounts. The local filters look redundant against the
request parameters; removing them trusts Composio with tenant isolation.
