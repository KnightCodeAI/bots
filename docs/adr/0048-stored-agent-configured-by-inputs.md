# 0048. A bot's stored agent is created once and changed only by configure inputs

- Status: accepted
- Code: `packages/adapters/src/bots/host.ts` (`onOpen`, `harness.root`, `root.configure`)

## Context

The harness stores each conversation's agent (model, extensions). A bot is reopened by any process, many times.
Changes the owner or the bot made (a model switch, `update_bot`) live in that stored agent.

## Decision

The agent's options are passed only when the root is first created. Afterwards the stored agent stands, and changes
arrive as `configure` inputs. On open, extensions the stored agent lacks (added to the product since the bot was made)
are added with a `configure`, not by recreating the agent.

## Consequences

A reopened bot keeps what it was told. Passing the current settings as the agent on every open would silently undo
model changes and configuration made through inputs.
