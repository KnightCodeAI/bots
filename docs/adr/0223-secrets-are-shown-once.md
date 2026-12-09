# 0223. Secrets and secret links are shown once and never read back

- Status: accepted
- Code: `packages/ui/src/features/settings/Vault.tsx` (`VaultEditor`), `packages/ui/src/features/connectors/AddServer.tsx`, `packages/ui/src/features/routines/TriggerPicker.tsx` (`WebhookFields`), `packages/ui/src/features/routines/RoutineCalendar.tsx` (`CalendarFeed`)

## Context

The owner gives the app credentials (vault items, MCP server secrets) and the app mints secret URLs (webhook
addresses, calendar feed links) that work like passwords. Anything an API returns can end up in a screenshot, a
browser extension or the model's context.

## Decision

Values go in once and are write-only: the API never returns a vault value or a server secret, and the model never
sees one. A webhook URL or feed link exists only in the mint response, is shown once and is not stored in the
routine; a new link replaces the old one and Turn off deletes it. Renaming a vault item means replacing it.

## Consequences

A leaked session or page cannot read stored secrets back. The owner must copy a link when it is made. Adding a
"reveal" or returning values from a read endpoint would break this.
