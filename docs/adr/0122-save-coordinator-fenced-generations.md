# 0122. Computer saves are fenced, numbered generations

- Status: accepted
- Code: `packages/core/src/computers/save-coordinator.ts` (`SaveCoordinator.acquire`, `save`, `restorePlan`, `SNAPSHOT_TTL_MS`)

## Context

Several jobs may save one computer (sleep, maintenance, a retry), in different processes, and an upload takes long.
Example: job A starts a save, stalls; job B starts a newer save and completes; A's upload then finishes. If A publishes,
the computer restores to older data than B saved.

## Decision

- Every save takes a lease with a generation one past every earlier one. The lease is taken under
  `pg_advisory_xact_lock` on the computer, held to the end of the transaction, so two leases taken at once get
  distinct generations.
- The upload runs outside any transaction (each step is one short transaction).
- After the upload the lease is checked again in the publishing `UPDATE`: a newer lease wins and the old save never
  publishes (`Fenced`). A failed or fenced save leaves the previous completed one as the truth.
- On wake the provider snapshot is used only when its generation matches the newest completed save and it is younger
  than `SNAPSHOT_TTL_MS` (30 days, the provider's snapshot expiry); otherwise that save's archive is restored.

## Consequences

Saves are immutable and older ones stay readable. Dropping the lock, the recheck after upload, or the generation match
on restore lets a stale save or snapshot replace newer work.
