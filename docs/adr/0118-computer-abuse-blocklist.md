# 0118. The computer blocks SMTP and mining pools, and the hosts block covers IPv6

- Status: accepted
- Code: `packages/core/src/computers/abuse.ts` (`BLOCKED_PORTS`, `BLOCKED_HOSTS`, `hostsBlock`, `netguardConfig`)

## Context

A bot's computer is a machine on our network that runs code the bot or the owner chooses. The two abuses that get a
hosting account suspended are outbound spam and cryptocurrency mining. The image enforces the rules with a connect()
guard loaded into every process (`apps/computer/netguard`) and a block in `/etc/hosts`, both written from these values
when the bridge starts.

## Decision

`BLOCKED_PORTS` is SMTP (25) and the usual stratum ports of mining pools (3333, 4444, 5555, 7777, 14444, 14433,
45700). `BLOCKED_HOSTS` are known pool hosts, and `hostsBlock` maps each one to `0.0.0.0` and to `::`. The IPv6 line
is required: with only the IPv4 entry, a resolver that asks for AAAA records gets no local answer and goes to DNS, so
the pool resolves and the block does nothing.

## Consequences

Mail must leave through a provider's API (port 587/465 or HTTPS), never direct SMTP. Dropping the `::` lines as
redundant reopens every blocked host over IPv6. Removing a port from the list reopens the matching pool protocol.
