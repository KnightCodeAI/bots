FROM node:26.15.1-bookworm-slim@sha256:7aca44a7e957ff8170d0ea1fcfdc4c5828cd31927abd829007d4e5b668ad207e AS build
COPY --from=oven/bun:1.3.14@sha256:e10577f0db68676a7024391c6e5cb4b879ebd17188ab750cf10024a6d700e5c4 /usr/local/bin/bun /usr/local/bin/bun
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
RUN bun run --filter '@heygofer/db' generate
RUN node infra/build.ts
RUN cd apps/web && bun run build

FROM node:26.15.1-bookworm-slim@sha256:7aca44a7e957ff8170d0ea1fcfdc4c5828cd31927abd829007d4e5b668ad207e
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
RUN cd packages/db && node /app/node_modules/prisma/build/index.js --version >/dev/null
ARG BOTS_VERSION=dev
ENV NODE_ENV=production \
	BOTS_DB_DIR=/app/packages/db/ \
	BOTS_VERSION=$BOTS_VERSION
EXPOSE 8080 8081
USER node
CMD ["node", "apps/api/dist/main.js"]
