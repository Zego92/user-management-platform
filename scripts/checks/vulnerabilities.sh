#!/usr/bin/env bash
# Dependency vulnerabilities and IaC misconfigurations with Trivy.
# Fails on HIGH/CRITICAL issues that have a fix. Accepted risks go to
# .trivyignore with a reason. The vulnerability DB is cached in a volume.

set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib/docker-tool.sh"

docker_tool "$TRIVY_IMAGE" --volume ump-trivy-cache:/cache -- \
  fs \
  --cache-dir /cache \
  --scanners vuln,misconfig \
  --severity HIGH,CRITICAL \
  --ignore-unfixed \
  --exit-code 1 \
  --no-progress \
  --skip-dirs node_modules \
  --skip-dirs graphify-out \
  --skip-dirs docs/private \
  /repo
