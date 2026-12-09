# 0182. The live view merges windows and numbers versions from the instance's start

- Status: accepted
- Code: `packages/core/src/threads/live-view.ts` (`ConversationTranscript`, `catchUp`)

## Context

Durable's conversation view is a sliding window, and clients reconnect to whichever instance holds the bot.

## Decision

A transcript merges every window into the whole conversation this instance has seen, so messages never drop out of a
watching client's view, keeping the ops between versions so a reconnecting client gets what it missed with no gap or
repetition. Versions start at the instance's start time, so a version from an earlier instance is never mistaken for
this one's; that client gets a full view. Each delivery is stored in `bot_frames` for history reads from any process.

## Consequences

Reconnects are seamless within an instance and safe across instances.
