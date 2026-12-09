# 0019. One API process holds the Discord gateway, chosen by a Postgres advisory lock

- Status: accepted
- Code: `packages/adapters/src/channels/discord-gateway.ts` (`holdDiscordGateway`, `LOCK`)

## Context

Discord delivers messages over one gateway WebSocket per app. If every API process opened it, each message would be
handled once per process.

## Decision

A process takes `pg_try_advisory_lock` on a dedicated connection and opens the gateway only while it holds the lock;
the others retry every 30 seconds. The lock is session-scoped, so it lives with that connection: on a connection error
the process drops the gateway, since another process may already have the lock.

## Consequences

Each message is heard once, and failover takes up to 30 seconds. Running the lock query on a pooled connection that is
released, or keeping the gateway after the connection errors, breaks the single-holder guarantee.
