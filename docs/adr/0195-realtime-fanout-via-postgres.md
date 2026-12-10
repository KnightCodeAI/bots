# 0195. Realtime updates travel as content-free NOTIFY signals plus re-reads

- Status: accepted
- Code: `packages/db/src/fanout.ts` (`publish`, `openFanout`, `topics`), `packages/db/src/bot-frames.ts` (`appendFrame`, `framesSince`), `packages/db/src/account-events.ts`

## Context

Several API processes hold sockets for one account; the process that runs a bot or makes a change is often another.

## Decision

After a write commits, the process publishes a signal on a narrow topic (an account, a bot) with Postgres NOTIFY; every
subscribed process hears it on one dedicated LISTEN connection (a direct connection, not a transaction pooler) and
re-reads what changed. Signals carry no content, so a missed one loses nothing a re-read does not repair; after a
reconnect listeners are told to re-read. NOTIFY is sent at commit, so a reader that hears it finds the row. A bot's
live-view deliveries are appended to `bot_frames` (last 500 versions) and account events kept five minutes for sockets
a little behind. The desktop relay's reply chunks are the one signal that carries content and is never re-read.

## Consequences

No extra message broker is needed, and lost signals self-heal. Putting content in signals would make a missed NOTIFY
lose data.
