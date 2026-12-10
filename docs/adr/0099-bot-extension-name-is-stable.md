# 0099. The bot's extension keeps one name and is rebuilt under it when its apps change

- Status: accepted
- Code: `packages/core/src/bots/agent.ts` (`BOT_EXTENSION`, `botExtensions`, `BotAgent.apps`)

## Context

A stored conversation records the extensions it uses by name and resolves them by that name when it resumes. A bot's
apps (connector tools and the apps prompt section) change over its life, and bots stored before any app existed must
still get them.

## Decision

The bot's sections, tools, hooks and its apps' tools are one extension installed under the fixed name `bots-core`.
When the bot's apps change, the extension is built again and installed under the same name. Tool search is a
separate extension installed beside it for deferred tools. A separate extension per app was rejected: older stored
conversations would not name it and would never pick it up.

## Consequences

Every stored conversation, old or new, resolves the current tools. Renaming `BOT_EXTENSION` breaks resolution for
every stored conversation.
