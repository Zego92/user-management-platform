#!/usr/bin/env bash

set -uo pipefail

old="${1:-}"
new="${2:-HEAD}"

cd "$(git rev-parse --show-toplevel)" || exit 0

git rev-parse --verify --quiet "${old}^{commit}" >/dev/null || exit 0
[[ "$(git rev-parse "$old")" == "$(git rev-parse "$new")" ]] && exit 0

changed="$(git diff --name-only "$old" "$new")"
touched() { grep -qE "$1" <<<"$changed"; }
say() { echo "sync: $*"; }

dev_api_running() {
  command -v docker >/dev/null 2>&1 &&
    docker compose -f compose.dev.yaml ps --status running --services 2>/dev/null | grep -qx api
}

if touched '^pnpm-lock\.yaml$'; then
  say "dependencies changed, running pnpm install"
  pnpm install --frozen-lockfile || say "pnpm install failed, run it manually"
  if dev_api_running; then
    say "restart the dev stack to rebuild its dependencies: pnpm docker:dev"
  fi
fi

if touched '^packages/contracts/openapi\.json$'; then
  say "API contract changed, regenerating client types"
  pnpm --filter @ump/contracts generate >/dev/null || say "type generation failed, run: pnpm --filter @ump/contracts generate"
fi

if touched '^apps/api/prisma/'; then
  say "database schema changed, regenerating the Prisma client"
  pnpm --filter @ump/api db:generate >/dev/null || say "prisma generate failed, run: pnpm --filter @ump/api db:generate"

  if dev_api_running; then
    say "applying migrations to the local dev database"
    docker compose -f compose.dev.yaml exec -T api pnpm --filter @ump/api db:migrate:deploy ||
      say "migration failed, run: docker compose -f compose.dev.yaml exec api pnpm --filter @ump/api db:migrate:deploy"
  else
    say "dev stack is not running; migrations apply on the next pnpm docker:dev"
  fi
fi

exit 0
