# 0166. Live widgets refresh from plain data reads and never call a model

- Status: accepted
- Code: `packages/core/src/pages/widgets.ts` (`refreshWidget`, `refreshRoutineWidgets`)

## Context

Page widgets show a routine's latest output, a connector read or a file, and refresh on a schedule.

## Decision

A refresh reads its source directly and shapes the data for the view; nothing on this path takes a model, so refreshes
cost the owner no tokens. A widget whose source cannot be read keeps its old data.

## Consequences

Dashboards can refresh often for free. Adding a model step here would bill the owner per refresh.
