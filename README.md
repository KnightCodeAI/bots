# KnightCode Bots

The hosted bot platform: bots that work for you across your apps, on their own computer, with your approval where it
matters. Private repository.

## Getting started

```bash
git clone --recurse-submodules https://github.com/KnightCodeAI/bots.git
cd bots
bun install
bun run hydrate:model-data   # the model catalog is generated, not committed
bun run generate:db          # the Prisma client
bun run check-types
```

Already cloned without `--recurse-submodules`: `git submodule update --init`.

## Layout

- `apps/web`, `apps/api`, `apps/worker`: the web app, the API and the worker.
- `apps/computer`: the user's computer image.
- `apps/desktop`: the Bots desktop app (its own app, not part of the KnightCode desktop app).
- `apps/cli`: Bots from the command line.
- `apps/evals`: evals.
- `packages/*`: core logic, adapters, ports, protocol, database, UI.
- `infra`: the server image, compose and Railway setup.
- `vendor/knightcode`: the KnightCode engine (`ai`, `chord`, `durable`, `env`, `mcp`, …), a submodule of the public
  `KnightCodeAI/knightcode` repository at a pinned commit. Engine changes are made there first, then the pin moves.

`AGENTS.md` has the development rules, `docs/DEPLOYING.md` how the service is deployed.
