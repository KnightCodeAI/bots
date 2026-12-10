# 0008. Chat frames are written one awaited call at a time, with versions past the stored ones

- Status: accepted
- Code: `packages/adapters/src/bots/host.ts` (`onOpen`: `live.version`, `watch.start`)

## Context

The holder streams the bot's live view to every process's sockets through `bot_frames`. A model streams many small
changes a second; a process that reopens the bot starts a new `LiveView` whose version counter starts low.

## Decision

- Each watch callback awaits its frame write. Changes committed meanwhile arrive folded into the next call, so a fast
  stream becomes fewer, larger frames instead of a queue of transactions.
- A new view's version starts after the newest stored frame's, so no socket mistakes its frames for older ones.

## Consequences

Database load stays bounded under fast streaming. Firing writes without awaiting them would queue one transaction per
token; starting versions at zero would make clients drop a reopened bot's frames as stale.
