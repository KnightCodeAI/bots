# 0227. Each real-backend browser test gets its own account, deleted after it

- Status: accepted
- Code: `apps/web/e2e/fixtures.ts` (`account` fixture, `LEFTOVERS`)

## Context

Against the real backend (`BOTS_BACKEND=real`) every test loads the same seed world the fake starts from, with the
same bot ids (`reviewer`, `inbox`, ...). `bots.id` is a global primary key (`0003_accounts_and_bots`), not scoped to an
account, so two accounts cannot hold a bot named `reviewer` at once. A test may also sign out, and Playwright runs a
retried test in a new worker process.

## Decision

The fixture creates a fresh account per test, seeds it, and deletes it afterwards by account id (not by the session,
which the test may have ended). Before deleting, it closes every page of the context: a page still polling objects
being reset would fail mid-request. An account that could not be deleted (the dev server went away) is written to
`.e2e/leftover-accounts`, a file rather than memory, because the retry runs in another process; the next test deletes
those before it seeds.

Rejected: one shared account reset between tests (a reset that misses state leaks into the next test), and per-test
bot ids (the reference seed and the screenshots name the bots).

## Consequences

Tests are independent and can run in any order. Each test pays an account create, seed and delete. Removing the
deletion, deleting by session, or keeping leftovers in memory makes the next test's seed fail on duplicate bot ids,
usually only after an unrelated failure, so the breakage looks random.
