# One image for KnightCode Bots' server: bots-api, bots-worker, the migrate step and the computer supervisor, picked by
# the command.
#   docker build -f infra/Dockerfile -t knightcode-bots .
#   node apps/api/dist/main.js | node apps/worker/dist/main.js | node infra/dist/migrate.js
#   | node infra/dist/supervisor.js
# Built from the repository root. Nothing in it depends on where it runs (Railway, compose, a plain VPS).

FROM node:24.22.1-bookworm-slim@sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c AS build
# bun is the workspace's package manager (bun.lock); the build stage only.
COPY --from=oven/bun:1.3.3@sha256:fbf8e67e9d3b806c86be7a2f2e9bae801f2d9212a21db4dcf8cc9889f5a3c9c4 /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /repo
COPY . .
# Install scripts stay off: Prisma's would download its schema engine here. The generator needs no engine, and the
# migrate step fetches the one for the runtime platform below.
RUN bun install --frozen-lockfile --ignore-scripts
# The model catalog's data is generated, not committed (CI does the same after its install); it fetches the providers'
# model lists. The generator swaps the data folder by renaming it, which an image layer's overlay filesystem refuses
# for a folder from an earlier layer, so the folder is first made again in this one.
RUN cd vendor/knightcode/packages/ai/src/providers && cp -r data data.tmp && rm -rf data && mv data.tmp data && cd /repo \
	&& bun run hydrate:model-data
RUN bun run --filter '@bots/db' generate
RUN node infra/build.ts
RUN cd apps/web && bun run build

# The runtime: the bundles, the web app, the database package (schema, migrations, Prisma CLI) and the few packages
# the bundles leave external.
FROM node:24.22.1-bookworm-slim@sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c
# Prisma's schema engine links against OpenSSL.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /repo/apps/api/dist apps/api/dist
COPY --from=build /repo/apps/worker/dist apps/worker/dist
COPY --from=build /repo/infra/dist infra/dist
COPY --from=build /repo/apps/web/dist apps/web/dist
COPY --from=build /repo/packages/db/prisma packages/db/prisma
COPY --from=build /repo/packages/db/prisma.config.ts packages/db/prisma.config.ts
COPY --from=build /repo/packages/db/package.json packages/db/package.json
COPY --from=build /repo/node_modules node_modules
# The schema engine for this platform, fetched and checked against its published SHA-256 by Prisma's own download
# code, once at build time so the running image needs no network for it.
RUN cd packages/db && node /app/node_modules/prisma/build/index.js --version >/dev/null
ENV NODE_ENV=production \
	BOTS_DB_DIR=/app/packages/db/
EXPOSE 8080 8081
USER node
CMD ["node", "apps/api/dist/main.js"]
