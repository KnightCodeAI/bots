# HeyGofer

The hosted bot platform: bots that work for you across your apps, on their own computer, with your approval where it
matters. Private repository.

## Run it yourself

On a Linux server with Docker (`infra/README.md` has the rest):

```bash
curl -fsSL https://raw.githubusercontent.com/KnightCodeAI/heygofer/main/infra/install.sh | sh -s -- \
  --origin https://bots.example.com --owner you@example.com
```

Or on Railway: [![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/deploy/YXemcf)

## Getting started

```bash
git clone --recurse-submodules https://github.com/KnightCodeAI/heygofer.git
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
- `apps/desktop`: the HeyGofer desktop app (its own app, not part of the KnightCode desktop app).
- `apps/evals`: evals.
- `packages/*`: core logic, adapters, ports, protocol, database, UI.
- `infra`: the server image, compose and Railway setup.
- `vendor/knightcode`: the KnightCode engine (`ai`, `chord`, `durable`, `env`, `mcp`, …), a submodule of the public
  `KnightCodeAI/knightcode` repository at a pinned commit. Engine changes are made there first, then the pin moves.

`AGENTS.md` has the development rules, `docs/DEPLOYING.md` how the service is deployed.

## License

Copyright (c) 2026 Raghav Seth. HeyGofer is free software under the GNU Affero General Public License, version 3
(`LICENSE`): you may use, change and share it, and if you run a changed copy as a service for others, you must offer
them its source. The KnightCode engine in `vendor/knightcode` is a separate work under its own MIT license
(`vendor/knightcode/LICENSE`).
