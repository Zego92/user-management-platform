#!/usr/bin/env bash

set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib/docker-tool.sh"

docker_tool "$TRIVY_IMAGE" --volume ump-trivy-cache:/cache -- \
  fs \
  --cache-dir /cache \
  --scanners vuln,misconfig \
  --severity HIGH,CRITICAL \
  --ignore-unfixed \
  --exit-code 1 \
  --quiet \
  --table-mode detailed \
  --skip-dirs node_modules \
  --skip-dirs graphify-out \
  --skip-dirs docs/private \
  /repo
