# 0075. Sockets read what changed from Postgres, one read at a time, and ack once the frame is held

- Status: accepted
- Code: `apps/api/src/sockets/hub.ts` (`SocketHub`, `HubSocket.resync`), `apps/api/src/sockets/bot-socket.ts` (`botSocket`, `reading`), `apps/api/src/sockets/ui-socket.ts` (`uiSocket`, `Watched`, `groups`, `ack`), `apps/api/src/sockets/serve.ts` (`serveSockets`, `queue`)

## Context

A bot runs in one bots-api process while the owner's socket may be connected to another. The fanout (Postgres
NOTIFY) can drop signals while it reconnects, and signals can arrive faster than a read completes. The client keeps
every frame it sent until it is acknowledged and resends it after a reconnect.

## Decision

- A fanout signal carries no data. It only says that a topic changed, and the socket reads the bot's newer frames or
  account events from Postgres (`framesSince`, `accountEventsSince`). A socket therefore sees work done on any
  process, and a missed signal costs only latency. After the fanout reconnects, `resync` makes every socket read
  again.
- Reads for one bot or group are chained on a promise (`reading`), and incoming frames on a socket are chained on a
  queue. Frames therefore leave in version order, and a submit is handled after the subscribe that came before it.
  Parallel reads would send versions out of order.
- A `subscribe` (including one sent again after a gap or a reconnect) restarts from the version the client says it
  holds.
- After auth, account events start from the latest one. Older state is loaded by the client through its routes, not
  replayed over the socket.
- `ack` means the frame is committed (held), not that the work finished. A group submit is acked on receipt because
  the group's run starts from it. The client stops resending a frame once it is acked.

## Consequences

Sockets are stateless and work across processes and reconnects. Each signal costs a database read. If signals carried
payloads, or reads ran in parallel, clients would see gaps or out-of-order versions. If acks were delayed until the
run finished, the client would resend long-running submits after a reconnect and duplicate them.
