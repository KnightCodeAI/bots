# 0042. S3 idle timeouts ignore reader backpressure, and upload parts copy their buffers

- Status: accepted
- Code: `packages/adapters/src/providers/object-storage/s3/index.ts` (`failWhenIdle`, `parts`)

## Context

Sockets to object storage fail after `IDLE_SOCKET_TIMEOUT_MS` without traffic, so a store that stops answering
cannot hold a request open. But a download whose reader stopped pulling (backpressure) also pauses the socket, and
that is not the store stalling. Separately, `parts` regroups an incoming stream into fixed-size parts, and the
stream's producer may reuse the buffers it yielded.

## Decision

- On the idle event, a paused socket is re-armed instead of destroyed; after it resumes, the store gets one full
  period before silence counts. A real stall is therefore caught within twice the limit.
- The leftover bytes of a chunk are held with `slice()` (a copy), not `subarray()` (a view), because the producer
  may overwrite the original buffer before the part is sent.

## Consequences

Slow consumers never get their downloads killed, and parts never contain overwritten bytes. Destroying on any idle
event breaks slow readers; replacing `slice()` with `subarray()` corrupts uploads from sources that reuse buffers.
