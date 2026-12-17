#!/usr/bin/env bash
# Secret scanning with Gitleaks.
#   staged   only what is about to be committed (pre-commit)
#   history  every commit in the repository (pre-push, CI)

set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib/docker-tool.sh"

mode="${1:-history}"
case "$mode" in
  staged) scope=(--pre-commit --staged) ;;
  history) scope=() ;;
  *)
    echo "Usage: $0 [staged|history]" >&2
    exit 2
    ;;
esac

docker_tool "$GITLEAKS_IMAGE" -- \
  git ${scope[@]+"${scope[@]}"} --redact --no-banner --verbose /repo
