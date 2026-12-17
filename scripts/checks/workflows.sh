#!/usr/bin/env bash
# GitHub Actions workflow linting with actionlint (includes shellcheck).

set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib/docker-tool.sh"

docker_tool "$ACTIONLINT_IMAGE" -- -color
