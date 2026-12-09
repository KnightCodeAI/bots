# 0115. browser_act's `do` is a plain string, not an enum

- Status: accepted
- Code: `packages/core/src/computers/browser-tools.ts` (`STEP_FIELDS`, `ACT_KINDS`)

## Context

browser_act is in the always-sent tool set, so its schema is paid for on every model request. An enum of every act
kind repeats each value in the JSON schema.

## Decision

`do` is a string whose description lists the kinds; an unknown value is refused with the list, so the model corrects
itself on the next call.

## Consequences

Fewer tokens per request, at the cost of a possible wasted call on a typo. Turning it into an enum looks like a type
improvement but raises the cost of every request.
