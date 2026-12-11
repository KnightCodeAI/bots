# 0039. Outside-text marks are cleared only while neither lane works

- Status: accepted
- Code: `packages/adapters/src/bots/routines.ts` (`routineStarting`)

## Context

A routine can run beside the chat (the alongside lane). Outside-text marks (`RUN_KEY`, `OTHERS_KEY`,
`COMPUTER_ALLOWED_KEY`) make every outward step ask the owner while untrusted text is in play.

## Decision

A routine's run clears the marks only when `laneBusy` says neither the chat nor an alongside run is working; a run
that starts while either works keeps them.

## Consequences

A routine starting beside a chat that read a web page cannot wipe the chat's marks and let that page's text act
unchecked. Clearing whenever the chat lane alone is idle would.
