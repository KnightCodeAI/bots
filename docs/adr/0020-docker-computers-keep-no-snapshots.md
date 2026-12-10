# 0020. Docker computers take no snapshots; a wake restores the last save

- Status: accepted
- Code: `packages/adapters/src/providers/computer/docker/index.ts` (`snapshot`)

## Context

A Docker computer could be snapshotted with `docker commit`, but every save would leave a new image on the host, and
the host's disk fills with images.

## Decision

The Docker provider rejects `snapshot`. A computer that sleeps is removed; a wake starts a container from the computer
image and restores the workspace from the last save's archive.

## Consequences

Disk use on the host stays bounded. Sleeping loses running processes and memory (unlike E2B, which pauses with
memory). Implementing `snapshot` with commits would quietly grow the host's image store until it fills.
