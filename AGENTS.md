# Development Rules

## What this repository is

HeyGofer: the hosted bot platform (web app, API, worker, computers), its desktop app and its command line.
It is private. KnightCode (the coding agent CLI and its desktop app) is a separate product in the public repository
`KnightCodeAI/knightcode`; nothing of HeyGofer lives there, and nothing of KnightCode's own apps lives here.

## Layout

Bun workspaces. Source runs directly under Node or Bun; there is no build step for development. The API and worker
run under Node: their connectors refuse to fetch under Bun, whose `fetch` skips the private-address check.

| Path | What it is |
| --- | --- |
| `apps/web` | The web app (Vite + React), mounting `BotsApp` from `packages/ui` |
| `apps/computer` | The user's computer image (Ubuntu, the env daemon, the bridge) |
| `docs` | The help pages and the invariants record |
| `apps/api` | The API server (Node) |
| `apps/worker` | The background worker (Node) |
| `apps/evals` | Evals for the bots' decisions and replies |
| `apps/desktop` | The HeyGofer desktop app, its own app. Holds the main-process client today; the shell is still to be built (see its README) |
| `packages/core` | Product logic: bots, runs, connectors, vault, nudges |
| `packages/adapters` | Implementations of the ports: providers, storage, computers, messaging |
| `packages/ports` | Provider-neutral interfaces and the job definitions |
| `packages/protocol` | The API contract (routes, entities) and the in-memory fake backend |
| `packages/db` | Prisma schema, migrations and the database client |
| `packages/ui` | The React components of the web app |
| `infra` | The server image (`Dockerfile`), the bundles, migrate, compose and Railway setup |
| `vendor/knightcode` | The KnightCode engine: a git submodule of the public repository at a pinned commit |
| `.agents/skills` | The skills every contributor's agent gets. `.claude/skills` is a copy made by `bun run sync:skills`; edit only `.agents/skills` |

The root `tsconfig.json` maps every `@heygofer/*` specifier to package source and the engine's `@knightcode/*` to
`vendor/knightcode/packages/*`, so imports resolve without a build.

## The engine (`vendor/knightcode`)

HeyGofer uses these engine packages from the public repository: `ai`, `chord`, `codemode`, `durable`, `env`, `mcp`,
`schema`, `telemetry`. They are workspaces of this repository, installed from the submodule.

- Never edit files under `vendor/knightcode`. An engine change is made in the public repository as an ordinary
  change there, and once it is merged, this repository moves the pin (`cd vendor/knightcode && git fetch && git
  checkout <sha>`, then commit the submodule change with the lockfile if it changed).
- `main` may only pin a commit that is on the public `main`; CI checks it (`bun run check:engine-pin`). While engine
  work HeyGofer needs is in review in the public repository, a HeyGofer PR may pin it and run the check with
  `--allow-branch <branch>`; it merges here only after the engine branch merged into public `main` (as a merge commit,
  so the pinned commit stays on `main`).
- After cloning: `git submodule update --init`. After pulling a pin change: `git submodule update`.
- `ignore = dirty` is set for the submodule because generating the model catalog writes into it.

## Conversational Style

- Keep answers short and concise
- No emojis in commits, issues, PR comments, or code
- No fluff or cheerful filler text (e.g., "Thanks @user" not "Thanks so much @user!")
- Technical prose only, be direct
- Use concise, clear, simple language. Define unavoidable jargon before using it.
- Explain non-trivial designs and problems as: problem, concrete example or short trace, then solution. State why the solution is necessary and distinguish it from optional complexity.
- Prefer concrete behavior and small illustrations over abstract summaries, dense terminology, or unexplained lists of changes.
- When the user asks a question, answer it first before making edits or running implementation commands.
- When responding to user feedback or an analysis, explicitly say whether you agree or disagree before saying what you changed.

## Code Quality

- Read files in full before wide-ranging changes, before editing files you have not fully inspected, and when asked to investigate or audit. Do not rely on search snippets for broad changes.
- `bun run format` formats `.ts`/`.tsx` with Prettier; never run `prettier --write` under `apps/`. Markdown is hand-wrapped at 120 columns.
- No `any`; `bun run lint` fails on a new one. Where one is truly needed, disable the rule on that line
  (`// oxlint-disable-next-line typescript/no-explicit-any -- <reason>`).
- Inline single-line helpers that have only one call site.
- Check `node_modules` for external API types; don't guess.
- Never remove or downgrade code to fix type errors from outdated deps; upgrade the dep instead.
- The root config sets `erasableSyntaxOnly`: no parameter properties, `enum`, `namespace`/`module`, `import =`, `export =`, or other constructs needing JS emit.
- Always ask before removing functionality or code that appears intentional.
- The model catalog (`vendor/knightcode/packages/ai/src/providers/data/`) is generated, not committed: nothing type-checks, tests or builds until you run `bun run hydrate:model-data`. From a home connection the generator also rewrites the one committed file, `agentrouter.json` (CI runners are refused by AgentRouter and keep the committed one), which can break the type check: restore it with `git -C vendor/knightcode checkout -- packages/ai/src/providers/data/agentrouter.json`.

## Rules the repo enforces

Agents copy what the code already does, so a rule lives in the code where it can: architecture first, then types,
then a check whose error names the fix, then a test. Prose here is last, for judgment calls only.

When the user corrects you, fix the mistake, then make it impossible with the `correct` skill and add or update a row
below. A rule enforced by nothing that is broken again is moved up a level in the same change.

| Rule | Enforced by |
| --- | --- |
| Prettier formatting | `bun run format:check` (CI, pre-commit) |
| Erasable TypeScript syntax only; scripts and `apps/computer` type-check too | `bun run check-types` (its `tsc -p` list) |
| Server packages keep to their layering, files under 1000 lines; no exceptions | `bun run check:boundaries` (CI) |
| `main` pins an engine commit on public `main` | `bun run check:engine-pin` (CI) |
| A lockfile change to external packages is reviewed | `scripts/check-lockfile-commit.ts` (pre-commit) |
| `.claude/skills` matches `.agents/skills` | `bun run check:skills` (CI) |
| No new oxlint findings: correctness rules, no `any`, no comments (decisions in `docs/adr`; `/delete-comment`) | `bun run lint` (CI, pre-commit); `.oxlintrc.json`, baseline in `scripts/checks/lint-baseline.json` |
| No AI attribution in commits or PRs; subjects and PR titles read `type(heygofer): message` | `scripts/checks/commit-message.ts` (commit-msg hook, CI) |
| A PR description holds the template's sections, pasted output, and an uploaded video for a screen change | `scripts/checks/pr-description.ts` (CI, rerun on each edit) |
| `packages/ui/src`: `framework` <- `client`, `primitives` <- `shared` <- `features/<name>` <- `shell`; a feature never imports another (its chat cards go in its `card.tsx`, a screen combining features in `shell/`) | `bun run check:structure` (CI, pre-commit) |
| Desktop `main`, `preload` and `renderer` share code only through `shared/`, not even types | `bun run check:structure` |
| `packages/core/src` folders import each other in no cycle | `bun run check:structure` |
| UI code uses `framework/hooks.ts` and `useResource`, not raw effects or timers; React's rules pass | `bun run lint` (`bots/no-raw-effects`; `bots` and `react` rules take no baseline) |
| Migrations already on `main` are never edited; new ones sort last | `bun run check:migrations` (CI, pre-commit) |
| Markdown lives in `docs/`, `.agents/skills/` and a listed few files; plans and reports go in the PR | `bun run check:markdown` (CI, pre-commit) |
| `verify-heygofer` cites only real commands, screens and files, and lists every UI feature folder | `bun run check:verification-docs`; CI drives the chat journey |
| AGENTS.md and skill descriptions stay within budget; `CLAUDE.md` is only `@AGENTS.md` | `bun run check:agent-context` (CI) |
| Code works on Windows (paths, shells, line endings) | `bun run lint` (`bots/windows-portable`); CI's `windows` job runs the checks and tests |

## Verification

Prove a change on the real artifact before opening its PR: run the feature, read the actual value, inspect the
diff. "It compiles" and "the tests pass" are not proof of behavior. The PR's `Verification` section carries the
evidence a reviewer checks instead of rereading the code. `verify-heygofer` drives the web app in a real browser; its
`features/` map says how to reach and prove each feature (`maintain-verification-skill` keeps it current), and
`record-evidence` records and uploads the video. `blast-radius` finds what a change breaks outside its diff.

## Commands

Run from the repo root unless stated otherwise.

- First time: `git submodule update --init`, `bun install`, `bun run hydrate:model-data`, `bun run generate:db`.
- After code changes (not docs): `bun run check-types` (full output, no tail), `bun run lint`, and for the web app and the UI package their own `bun run typecheck`. Fix every error before committing. Fixing an old lint finding: `bun run lint:update` lowers the baseline.
- Tests are per-package: `bun x vitest --run test/specific.test.ts` from the package root. The server suites need Postgres (`BOTS_TEST_DATABASE_URL`) and the object-store cases S3-compatible storage (`BOTS_TEST_S3_URL`); see `.github/workflows/ci.yml`.
- `bun run test` runs every HeyGofer workspace's suite one after another; `bun run test:engine` runs the engine packages'.
- The capability evals call live models and cost money; tests never run them. `bun run evals doctor --fix`, then
  `bun run evals run --tier pr --repeat 1 --budget 5`; see `apps/evals/README.md`.
- If you create or modify a test file, run it and iterate on test or implementation until it passes.
- For ad-hoc scripts, write them to a temp file, run, edit if needed, remove when done.
- Never commit unless the user asks.

## Dependency and Install Security

- Treat dependency and `bun.lock` changes as reviewed code. Direct external deps stay pinned to exact versions (`.npmrc` sets `save-exact=true`). Newly resolved versions must be two days old: `bunfig.toml` sets `minimumReleaseAge`, the setting bun enforces, and `.npmrc` keeps `min-release-age=2` for npm, which bun does not read. The gate only filters resolution; bun installs what `bun.lock` already records without rechecking it, frozen installs included, so reviewing the lockfile diff stays the control for those entries.
- When updating `undici`, first read its release notes for the target version and check for changes that affect HeyGofer.
- Install with `bun install`; CI-style with `bun install --frozen-lockfile`.
- `bunfig.toml` pins `linker = "hoisted"` on purpose: the engine's tests assume one physical copy of each dependency. Do not change it.
- New deps with lifecycle scripts require review; never add one silently.
- Pre-commit blocks `bun.lock` commits that change external packages unless `HEYGOFER_ALLOW_LOCKFILE_CHANGE=1`. Don't bypass unless the user wants the lockfile change committed.

## Git

Multiple sessions may be running in this cwd at the same time, each modifying
different files. Git operations that touch unstaged, staged, or untracked files
outside your own changes will stomp on other sessions' work. Follow these rules:

- Only commit files YOU changed in THIS session. Stage explicit paths; never `git add -A` / `git add .`.
- Before committing, run `git status` and verify you are only staging your files.
- Never run `git reset --hard`, `git checkout .`, `git clean -fd`, `git stash`, or `git commit --no-verify`.
- If a rebase or merge conflicts in a file you did not modify, abort and ask the user. Never force push.
- This repository is private and must stay so. Never push HeyGofer code to the public `KnightCodeAI/knightcode`
  repository, and never copy HeyGofer code into it.

## Deploying

Railway runs `infra/Dockerfile` (`railway up` for `api`, then `worker`; see `infra/railway/README.md`).
The build context is the repository root including `vendor/knightcode`, so initialize the submodule before
`railway up` or `docker build`. Plain `railway up` uploads the working tree, other sessions' uncommitted edits
included, and `git archive` alone leaves `vendor/knightcode` empty: deploy a clean export made with
`infra/railway/export.sh <dir>`, then `railway up <dir> --path-as-root --service api` (then `worker`).

## User Override

If the user's instructions conflict with any rule in this document, ask for
explicit confirmation before overriding. Only then execute their instructions.
