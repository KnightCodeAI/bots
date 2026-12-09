# 0202. The evals test suite runs one file at a time, with long timeouts

- Status: accepted
- Code: `apps/evals/vitest.config.ts` (`maxWorkers`, `hookTimeout`, `testTimeout`)

## Context

Each eval attempt in the tests creates and migrates a Postgres database of its own on the shared test server
(`BOTS_TEST_DATABASE_URL`) and boots a bots-api in process, with its own pools. Several test files at once multiply
those connections and can exhaust the server's connection limit; the failure shows up as a random connection error,
not as a clear test failure.

## Decision

`maxWorkers: 1` runs the test files one after another. `hookTimeout` is 120 s and `testTimeout` 300 s because a
database migration plus an API boot, and an attempt that drives a full scenario, take that long on a slow machine.

Rejected: parallel files with a smaller pool per attempt (the pools are the product's own settings, and the stack
should match production).

## Consequences

The suite is slower but its connection use is bounded. Raising `maxWorkers`, or cutting the timeouts to the Vitest
defaults, gives intermittent connection errors and timeouts on CI rather than a clean failure.
