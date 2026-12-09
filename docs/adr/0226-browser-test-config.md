# 0226. Browser tests never retry, never write missing snapshots, and run serially against the real backend

- Status: accepted
- Code: `apps/web/playwright.config.ts` (`fullyParallel`, `workers`, `timeout`, `updateSnapshots`,
  `webServer.reuseExistingServer`)

## Context

The web app's Playwright suite runs against the in-memory fake by default and against the real API and Worker with
`BOTS_BACKEND=real`. The `reference` project compares screens to captures that live outside the repository.

## Decision

- No retries: a test that passes only on a second try is a failure to fix, not a pass.
- Against the real backend: one worker and no parallelism, because there is one API and worker and every test seeds the
  same bot ids; longer test and expect timeouts, because the real Worker keeps objects in local SQLite and a busy disk
  stalls it for seconds.
- `updateSnapshots: "none"`: in the reference project, writing a missing snapshot would put our own screen where the
  reference capture belongs. Baselines are made explicitly with `--update-snapshots`.
- `reuseExistingServer` only for the fake and never in CI: a dev server left from the other mode would serve the wrong
  backend.

## Consequences

Flaky tests surface instead of hiding. Real-backend runs are slow. Turning on retries, parallel real runs, snapshot
writing, or server reuse across modes makes the suite pass for the wrong reasons.
