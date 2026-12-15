# Coding tasks (parked)

Taken out on 2026-12-10 to keep HeyGofer small while the core features are made solid. The code is in git history:
restore from commit `5dbfc929` (the last `main` that had it).

The GitHub App stays: bots still comment on GitHub, and GitHub events still start routines. Its install page moved
from Settings, Coding to Settings, GitHub (`packages/ui/src/features/settings/GitHub.tsx`, route `getGitHubSettings`).

## What it did

A bot with a computer could hand a coding job to KnightCode with the `start_coding_task` tool: a GitHub repository
(`owner/name`) and a task that said everything to do. The run went through the owner's approval rules (`coding.run`).
KnightCode cloned the repository on the bot's computer, made the change and committed it in the bot's name. The bot
then opened a pull request. A card in the chat showed the run (starting, running, opened, no changes, failed,
stopped), and the owner could stop it. When the pull request was merged or closed on GitHub, the card said so.

Runs used only provider sign-ins (subscriptions), never API keys. Each run got a short-lived pass for one provider.
The owner could pick one model for all coding runs under Settings, Coding. Runs had a time limit and a lease, and the
bot's alarm checked for stuck runs.

## Where it lived

| Part | Path at `5dbfc929` |
| --- | --- |
| Runs, leases, the run script and run tokens | `packages/core/src/runs/` |
| The bot's `start_coding_task` tool | `packages/core/src/runs/coding-tool.ts` |
| Starting, checking, stopping runs, opening the pull request | `packages/adapters/src/bots/coding.ts` |
| Run callbacks (`/api/coding/credential`, `/api/coding/status`) | `apps/api/src/app.ts` (`mountCodingRuns`) |
| Settings and stop routes | `apps/api/src/routes/coding.ts` |
| Pull request merged or closed back to the card | `packages/core/src/routines/github.ts` (`codingPull`) |
| Stuck-run check on the bot alarm | `apps/worker/src/jobs.ts` (`checkCoding`) |
| Chat card and settings page | `packages/ui/src/features/chat/cards/CodingCard.tsx`, `packages/ui/src/features/settings/Coding.tsx` |
| KnightCode CLI and Node 24 in the computer image | `apps/computer/Dockerfile` |
| Tests | `apps/api/test/coding.test.ts`, `packages/core/test/runs.test.ts` |
| Decisions | `docs/adr/0009-coding-run-hold-and-detach.md`, `docs/adr/0179-coding-runs-on-the-computer.md` |

The `coding_runs` table (migration `0016_coding`) and the saved coding model stay in the database. Account deletion
still clears the table. Coding cards already in a chat now draw nothing.

## Before bringing it back

- Decide whether HeyGofer should run coding at all, or hand coding work to KnightCode itself.
- Rebuild the computer image with the CLI again, and run one task end to end on staging.
