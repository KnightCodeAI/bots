# Command line (parked)

Taken out on 2026-12-14 to keep the first release small. It was never published: the package was private and ran
from source. The code is in git history: restore from commit `a2859f6a` (the last `main` that had it).

What stays: API keys, the MCP server at `/v1/mcp` and the HTTP API at `/v1/bots/<bot>/work`, which is what the
command line called. Settings, API & agents now shows MCP and HTTP only.

## What it did

`knightcode-bots`, run with `node --experimental-strip-types apps/cli/src/main.ts`:

- `login <key> [--url <origin>]` saved an API key in `~/.knightcode/bots.json` (or read `KNIGHTCODE_BOTS_KEY` and
  `KNIGHTCODE_BOTS_URL`).
- `run <bot> "<work>" --wait` sent work to a bot and printed its answer; `list`, `chat <bot>` and `work <id>` read
  bots, a chat and a piece of work.

## Where it lived

| Part | Path at `a2859f6a` |
| --- | --- |
| The command | `apps/cli/src/main.ts`, `apps/cli/src/bots-command.ts` |
| Tests | `apps/cli/test/bots-command.test.ts` |
| The commands shown in Settings, API & agents | `packages/ui/src/features/settings/ApiKeys.tsx` |
| Help | `docs/help/api.md` |

## Before bringing it back

Publish it (npm or a release download) so people can install it without a checkout, and decide its name with the
product name.
