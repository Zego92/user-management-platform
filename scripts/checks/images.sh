#!/usr/bin/env bash

set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib/docker-tool.sh"

for app in api web; do
  image="ump-$app:scan"
  docker build --quiet --pull --no-cache-filter production \
    --file "$REPO_ROOT/apps/$app/Dockerfile" --tag "$image" "$REPO_ROOT" >/dev/null

  docker_tool "$TRIVY_IMAGE" \
    --volume ump-trivy-cache:/cache \
    --volume /var/run/docker.sock:/var/run/docker.sock:ro -- \
    image \
    --cache-dir /cache \
    --severity HIGH,CRITICAL \
    --ignore-unfixed \
    --exit-code 1 \
    --quiet \
    --table-mode detailed \
    "$image"
done
