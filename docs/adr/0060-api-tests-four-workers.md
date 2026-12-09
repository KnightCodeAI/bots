# 0060. The API test suite runs at most four files at once

- Status: accepted
- Code: `apps/api/vitest.config.ts` (`maxWorkers`)

## Context

Each API test file creates its own database and starts two or three API processes, each with its own connection
pools. On a 16-core machine Vitest's default worker count ran enough files at once to reach the test Postgres'
default limit of 100 connections, and tests failed with connection errors.

## Decision

`maxWorkers: 4`, a limit chosen from that measurement.

Rejected: raising Postgres' `max_connections` on every developer machine and CI runner.

## Consequences

The suite fits the default Postgres. Raising the limit, or adding API processes per file, can bring the connection
failures back on machines with many cores, where CI on a smaller runner would not show them.
