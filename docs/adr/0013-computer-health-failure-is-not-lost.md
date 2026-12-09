# 0013. A failed bridge health check throws; it never reports the computer lost

- Status: accepted
- Code: `packages/adapters/src/providers/computer/docker/index.ts` (`reconnect`), `packages/adapters/src/providers/computer/e2b/index.ts` (`reconnect`)

## Context

`reconnect` returns false when the machine is gone, and the caller then treats the computer as lost: its leases and
reservation are released and it is provisioned again from the last save. A bridge that answers `/health` with an error
(still starting, briefly overloaded) is a different situation: the disk and the machine are still there.

## Decision

When the machine exists but `/health` fails, `reconnect` throws ("the computer bridge is unavailable") instead of
returning false, so the step fails and is retried with the leases and reservation intact.

## Consequences

A transient bridge fault costs a retry, not a rebuild. Returning false there instead would throw away a live machine
and its unsaved work on every hiccup.
