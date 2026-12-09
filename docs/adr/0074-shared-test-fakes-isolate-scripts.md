# 0074. Shared test fakes keep each test's scripted answers out of other requests' reach

- Status: accepted
- Code: `apps/api/test/support/fake-model-server.ts` (`takeMemory`, `memoryFor`, `beatsFor`, the `helper` branch), `apps/api/test/support/composio-emulator.ts` (`failTriggers`, the `GMAIL_FETCH_EMAILS` reply)

## Context

One fake model server and one Composio emulator serve a whole test file, and several bots and accounts make requests
to them at once. Besides the bot's own turns, a run makes background model calls nobody scripts: the after-run memory
extraction, the daily tidy, recall's pick, the quick-update writer. If those calls drew from the same queues as the
bot's turns, they would take replies a test scripted for its chat.

Example: a test scripts `forBot: { Ada: ["Noted."] }`. Ada's previous run ends and its memory extraction starts late.
If the extraction took the next reply for Ada, the chat turn would get the default "You said: ..." and the test would
fail only sometimes.

## Decision

Each background caller has its own script, keyed so only the intended request can take it, and a harmless default
when nothing matches:

- The memory helper answers from `memoryFor`, keyed by text in the run's transcript, and only the after-run
  extraction takes it; recall, tidy and a late extraction for another run get `"[]"`.
- The quick-update writer answers from `beatsFor` by bot name, else `SKIP`, so no other test sees an update.
- The finish check and the router have their own keyed scripts and their own request logs.
- The Composio emulator's failure injection for triggers (`__fail_triggers`) is counted per `user_id`, and the sent
  mail it returns names the `user_id`, so a test can fail or script one account without touching others.

We rejected one shared reply queue for every request: simpler, but any background call consumes scripted replies and
tests flake by timing.

## Consequences

Tests can script one bot or account without knowing what else runs. Adding a new background model call means giving
it its own keyed script and default in the fake. Routing a helper's request into the general queue, or making a
failure counter global, reintroduces intermittent failures that no single test run reliably shows.
