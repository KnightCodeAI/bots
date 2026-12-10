# 0010. The Composio client re-checks list filters, and the emulator ignores them to prove it

- Status: accepted
- Code: `packages/adapters/src/providers/integration/composio/index.ts` (`triggerTypes`), `apps/api/test/support/composio-emulator.ts` (`TRIGGER_TYPES`, `GET /api/v3/triggers_types`)

## Context

Composio's list endpoints take filters such as `toolkit_slugs`, but Composio has returned unfiltered lists before
(its auth-config list ignored the toolkit filter). An unfiltered event-type list would offer another app's events
for a routine, for example Slack events on a Gmail connection.

## Decision

`triggerTypes` sends `toolkit_slugs` and still keeps only items whose `toolkit.slug` matches (or, without one, whose
slug starts with the toolkit's prefix). The emulator's `/api/v3/triggers_types` deliberately ignores the filter and
returns every toolkit's types across two pages, so the tests exercise both the client-side filter and the cursor.

We rejected trusting the server's filter: it saves a few lines but breaks silently the next time Composio ignores it.

## Consequences

The client is safe against a server that ignores the filter. Making the emulator honour `toolkit_slugs` would look
like a fidelity fix, but the tests would then pass with the client-side filter removed, and no test would catch it.
