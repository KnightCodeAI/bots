# 0130. App access is checked again when a tool call runs, not only when tools are offered

- Status: accepted
- Code: `packages/core/src/connectors/app-tools.ts` (`appTools`, `executeAppTool`, `resolveTool`), `packages/core/src/connectors/mcp-tools.ts` (`appIds`)

## Context

A bot's app tools are registered when a run starts, but the owner can remove an app from the bot, disconnect it or
block a tool while the run goes on, and a durable run may execute a call long after it was offered.

## Decision

At execution the tool re-reads the bot's app ids, the connection and the permission, and checks again after provider
metadata loads, since a settings edit may land meanwhile. At discovery and at execution a tool must belong to the
toolkit of the app whose connection authorizes it, so one app's authorization never runs another toolkit's tool. Files
a call sends are pinned before the approval gate, so the owner approves exactly those bytes, and the account a call
names travels in its arguments so an approved call never falls back to another account.

## Consequences

Revoked access takes effect on the next call, not the next run. Removing any of these checks lets an earlier offer keep
access the owner withdrew, or lets an approval cover different files or a different account.
