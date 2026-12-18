#!/usr/bin/env bash

set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib/docker-tool.sh"

docker_tool "$ACTIONLINT_IMAGE" -- -color
