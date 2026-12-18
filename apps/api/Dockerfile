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
    pnpm install --frozen-lockfile --ignore-scripts --filter @ump/api

COPY tsconfig.base.json ./
COPY apps/api apps/api
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm --filter @ump/api build \
 && pnpm --filter @ump/api deploy --prod --legacy --ignore-scripts /out \
 && cp -R apps/api/dist /out/dist

FROM build AS migrate
ENV CHECKPOINT_DISABLE=1
WORKDIR /repo/apps/api
RUN ./node_modules/.bin/prisma version >/dev/null
ENV HOME=/tmp
USER 1000:1000
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && if [ \"$SEED\" = \"true\" ]; then ./node_modules/.bin/tsx prisma/seed.ts; fi"]

FROM node:26.15.0-alpine AS production
ENV NODE_ENV=production \
    PORT=3000
# hadolint ignore=DL3017
RUN apk upgrade --no-cache \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/dist ./dist
USER 1000:1000
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD ["wget", "-qO-", "http://127.0.0.1:3000/health/live"]
CMD ["node", "dist/main.js"]
