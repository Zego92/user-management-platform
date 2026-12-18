# syntax=docker/dockerfile:1
FROM node:26.15.0-alpine

ARG PNPM_VERSION=12.29.0
RUN npm install --global pnpm@${PNPM_VERSION}

WORKDIR /repo
RUN chown 1000:1000 /repo
USER 1000:1000

COPY --chown=1000:1000 package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --chown=1000:1000 apps/api/package.json apps/api/
COPY --chown=1000:1000 apps/web/package.json apps/web/
COPY --chown=1000:1000 tests/e2e/package.json tests/e2e/
COPY --chown=1000:1000 packages/contracts/package.json packages/contracts/

RUN --mount=type=cache,id=pnpm-store-dev,target=/home/node/.local/share/pnpm/store,uid=1000,gid=1000 \
    pnpm install --frozen-lockfile --ignore-scripts
