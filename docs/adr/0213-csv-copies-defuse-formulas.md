# 0213. Tables copied as CSV defuse spreadsheet formulas

- Status: accepted
- Code: `packages/ui/src/shared/rich/copy-text.ts` (`tableCsv`)

## Context

Bots quote web pages into tables. A cell starting with `=`, `+`, `@`, a tab, a carriage return or a non-numeric `-`
is run as a formula when the CSV is pasted into a spreadsheet (CSV injection), which can exfiltrate data or run
commands through DDE.

## Decision

Such cells are prefixed with a quote mark; a plain negative number or percentage stays a number.

## Consequences

Pasted tables are inert. Removing the prefix, or widening the "is a number" check, reopens CSV injection from any
page a bot read.
