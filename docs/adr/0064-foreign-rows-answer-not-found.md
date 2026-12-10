# 0064. Another account's resource is answered as not found

- Status: accepted
- Code: `apps/api/src/routes/routine.ts` (`routineBot`), `apps/api/src/routes/index.ts` (`answerApproval`), `apps/api/src/server.ts` (bot socket `verifyTicket`), `apps/api/src/sockets/ui-socket.ts` (`groupFrame`)

## Context

Ids appear in URLs and frames, and anyone can guess or replay them. A 403 would confirm that the id exists in another
account.

## Decision

Lookups run in the account's row-level-security scope, so another account's row reads as missing. Routines,
approvals, groups and bot sockets all answer 404 `not_found` or "no such …", the same as for an id that never
existed.

## Consequences

Responses do not reveal whether an id exists elsewhere. If a route checked ownership after a system-scope read and
answered 403, it would leak that the id exists.
