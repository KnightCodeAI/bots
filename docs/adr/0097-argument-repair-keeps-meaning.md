# 0097. Tool arguments are repaired only where the meaning is certain; the schema still validates

- Status: accepted
- Code: `packages/core/src/bots/argument-repair.ts` (`repairToolArguments`), `packages/core/src/bots/agent.ts` (`withArgumentRepair`)

## Context

Models, small and local ones most, send arguments a schema refuses or misreads: a list as a JSON string, "true" as
text, `fileName` for `file_name`, an enum value in the wrong case. The engine's own coercion makes one of these worse:
it wraps a JSON-string list whole as a one-element list of that string.

## Decision

Before the engine validates, apply only repairs that keep the value's meaning exactly (parse a JSON-string list,
read yes/no text as a boolean, map the other case style or the plural list field to the field the tool has, fix enum
case). Anything else is left for the schema to refuse, and the engine still validates the repaired result. A lenient
coercer that guesses was rejected: a wrong guess runs a tool with arguments the model did not mean.

## Consequences

Smaller models succeed more often with no change in what a call does. Adding a repair that guesses (truncating,
picking a nearest enum, dropping fields) would turn refusals the model can correct into silent wrong actions.
