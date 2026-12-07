# Development Rules

## What this repository is

KnightCode Bots: the hosted bot platform (web app, API, worker, computers), its desktop app and its command line.
It is private. KnightCode (the coding agent CLI and its desktop app) is a separate product in the public repository
`KnightCodeAI/knightcode`; nothing of Bots lives there, and nothing of KnightCode's own apps lives here.

## Layout

Bun workspaces. Source runs directly under Node or Bun; there is no build step for development.

| Path | What it is |
| --- | --- |
| `apps/bots/web` | The web app (Vite + React), mounting `BotsApp` from `packages/bots-ui` |
| `apps/bots/computer` | The user's computer image (Ubuntu, the env daemon, the bridge) |
| `apps/bots/docs` | The help pages and the invariants record |
| `apps/bots-api` | The API server (Node) |
| `apps/bots-worker` | The background worker (Node) |
| `apps/bots-evals` | Evals for the bots' decisions and replies |
| `apps/bots-desktop` | The Bots desktop app, its own app. Holds the main-process client today; the shell is still to be built (see its README) |
| `apps/bots-cli` | Bots from the command line |
| `packages/bots-core` | Product logic: bots, runs, connectors, vault, nudges |
| `packages/bots-adapters` | Implementations of the ports: providers, storage, computers, messaging |
| `packages/bots-ports` | Provider-neutral interfaces and the job definitions |
| `packages/bots-protocol` | The API contract (routes, entities) and the in-memory fake backend |
| `packages/bots-db` | Prisma schema, migrations and the database client |
| `packages/bots-ui` | The React components of the web app |
| `infra/bots` | The server image (`Dockerfile`), the bundles, migrate, compose and Railway setup |
| `vendor/knightcode` | The KnightCode engine: a git submodule of the public repository at a pinned commit |

The root `tsconfig.json` maps every `@knightcode/*` specifier to package source, the engine's to
`vendor/knightcode/packages/*`, so imports resolve without a build.

## The engine (`vendor/knightcode`)

Bots uses these engine packages from the public repository: `ai`, `chord`, `codemode`, `durable`, `env`, `mcp`,
`schema`, `telemetry`. They are workspaces of this repository, installed from the submodule.

- Never edit files under `vendor/knightcode`. An engine change is made in the public repository as an ordinary
  change there, and once it is merged, this repository moves the pin (`cd vendor/knightcode && git fetch && git
  checkout <sha>`, then commit the submodule change with the lockfile if it changed).
- `main` may only pin a commit that is on the public `main`; CI checks it (`bun run check:engine-pin`). While engine
  work Bots needs is in review in the public repository, a Bots PR may pin it and run the check with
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
- Formatting is Prettier, configured in `.prettierrc`: tabs, 120 columns, LF. `bun run format` formats `.ts`/`.tsx`. `.prettierignore` keeps it out of `apps/` (never run `prettier --write` there) and `vendor/`. Prose is not formatted — Markdown is hand-wrapped, keep it that way.
- No `any` unless absolutely necessary.
- Inline single-line helpers that have only one call site.
- Check `node_modules` for external API types; don't guess.
- Never remove or downgrade code to fix type errors from outdated deps; upgrade the dep instead.
- The root config sets `erasableSyntaxOnly`: no parameter properties, `enum`, `namespace`/`module`, `import =`, `export =`, or other constructs needing JS emit.
- The server packages keep to their layering: `bun run check:boundaries` (`scripts/checks/bots-import-boundaries.test.mjs`). Old violations are frozen in its allowlist with a reason; nothing new is added there.
- Always ask before removing functionality or code that appears intentional.
- The model catalog (`vendor/knightcode/packages/ai/src/providers/data/`) is generated, not committed: nothing type-checks, tests or builds until you run `bun run hydrate:model-data`. From a home connection the generator also rewrites the one committed file, `agentrouter.json` (CI runners are refused by AgentRouter and keep the committed one), which can break the type check: restore it with `git -C vendor/knightcode checkout -- packages/ai/src/providers/data/agentrouter.json`.
- Code must work on Windows as well as POSIX. Path joins, spawned shells, and line endings are the usual breakages.

## Commands

Run from the repo root unless stated otherwise.

- First time: `git submodule update --init`, `bun install`, `bun run hydrate:model-data`, `bun run generate:db`.
- After code changes (not docs): `bun run check-types` (full output, no tail), and for the web app and the UI package their own `bun run typecheck`. Fix every error before committing.
- Tests are per-package: `bun x vitest --run test/specific.test.ts` from the package root. The server suites need Postgres (`BOTS_TEST_DATABASE_URL`) and the object-store cases S3-compatible storage (`BOTS_TEST_S3_URL`); see `.github/workflows/ci.yml`.
- `bun run test` runs every Bots workspace's suite one after another; `--engine` adds the engine packages' suites.
- The capability evals call live models and cost money; tests never run them. `bun run evals doctor --fix`, then
  `bun run evals run --tier pr --repeat 1 --budget 5`; see `apps/bots-evals/README.md`.
- If you create or modify a test file, run it and iterate on test or implementation until it passes.
- For ad-hoc scripts, write them to a temp file, run, edit if needed, remove when done.
- Never commit unless the user asks.

## Dependency and Install Security

- Treat dependency and `bun.lock` changes as reviewed code. Direct external deps stay pinned to exact versions (`.npmrc` sets `save-exact=true`). Newly resolved versions must be two days old: `bunfig.toml` sets `minimumReleaseAge`, the setting bun enforces, and `.npmrc` keeps `min-release-age=2` for npm, which bun does not read. The gate only filters resolution; bun installs what `bun.lock` already records without rechecking it, frozen installs included, so reviewing the lockfile diff stays the control for those entries.
- When updating `undici`, you MUST read its changelog/release notes for the target version and evaluate whether any changes may affect functionality before applying the update.
- Install with `bun install`; CI-style with `bun install --frozen-lockfile`.
- `bunfig.toml` pins `linker = "hoisted"` on purpose: the engine's tests assume one physical copy of each dependency. Do not change it.
- New deps with lifecycle scripts require review; never add one silently.
- Pre-commit blocks `bun.lock` commits that change external packages unless `KNIGHTCODE_ALLOW_LOCKFILE_CHANGE=1`. Don't bypass unless the user wants the lockfile change committed.

## Git

Multiple sessions may be running in this cwd at the same time, each modifying
different files. Git operations that touch unstaged, staged, or untracked files
outside your own changes will stomp on other sessions' work. Follow these rules:

- Only commit files YOU changed in THIS session. Stage explicit paths; never `git add -A` / `git add .`.
- Before committing, run `git status` and verify you are only staging your files.
- Message format: `{feat,fix,docs,refactor,chore,test}(bots): <message>`. Informative and concise.
- Never add `Co-Authored-By` or other AI-attribution trailers to commit messages.
- Never run `git reset --hard`, `git checkout .`, `git clean -fd`, `git stash`, or `git commit --no-verify`.
- If a rebase or merge conflicts in a file you did not modify, abort and ask the user. Never force push.
- This repository is private and must stay so. Never push Bots code to the public `KnightCodeAI/knightcode`
  repository, and never copy Bots code into it.

## Deploying

Railway runs `infra/bots/Dockerfile` (`railway up` for `api`, then `worker`; see `infra/bots/railway/README.md`).
The build context is the repository root including `vendor/knightcode`, so initialize the submodule before
`railway up` or `docker build`. Plain `railway up` uploads the working tree, other sessions' uncommitted edits
included, and `git archive` alone leaves `vendor/knightcode` empty: deploy a clean export made with
`infra/bots/railway/export.sh <dir>`, then `railway up <dir> --path-as-root --service api` (then `worker`).

## User Override

If the user's instructions conflict with any rule in this document, ask for
explicit confirmation before overriding. Only then execute their instructions.
