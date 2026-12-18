# syntax=docker/dockerfile:1

FROM node:26.15.0-alpine AS build
ARG PNPM_VERSION=12.29.0
RUN npm install --global pnpm@${PNPM_VERSION}
WORKDIR /repo

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY tests/e2e/package.json tests/e2e/
COPY packages/contracts/package.json packages/contracts/
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts --filter @ump/web...

COPY tsconfig.base.json ./
COPY packages/contracts/openapi.json packages/contracts/
COPY apps/web apps/web
RUN pnpm --filter @ump/contracts generate \
 && pnpm --filter @ump/web build

FROM nginxinc/nginx-unprivileged:1.31.7-alpine AS production
USER root
# hadolint ignore=DL3017
RUN apk upgrade --no-cache
USER 101
COPY infrastructure/nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY infrastructure/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD ["wget", "-qO-", "http://127.0.0.1:8080/healthz"]
