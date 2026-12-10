# 0200. The evals' Postgres and computer supervisor listen on loopback only

- Status: accepted
- Code: `apps/evals/src/environment.ts` (`containerUrl`, `ensureDatabase`), `apps/evals/src/computer.ts` (`supervisorToken`, `ensureSupervisor`)

## Context

`bun run evals doctor --fix` starts two long-lived Docker containers on the developer's machine: a disposable
Postgres (`bots_owner` / `bots_evals`) and the computer supervisor, which mounts `/var/run/docker.sock` and authenticates
with the fixed token `bots-evals-supervisor-token-local`. Both credentials are committed in the source.

## Decision

Both containers publish their port as `127.0.0.1:<port>:<container port>`, never on all interfaces. Fixed, public
credentials are acceptable only because nothing outside this machine can reach the ports. Random per-run secrets
were rejected: the containers are shared across attempts and runs, and the harness must find them again without state.

## Consequences

No secret management for local evals. Changing either `-p` to a bare `<port>:<port>` (or Docker's default binding)
exposes a database with a known password, and a Docker-socket-holding service with a known token, which is root on the
host, to the network. Any new eval container that holds secrets or the Docker socket must bind loopback too.
