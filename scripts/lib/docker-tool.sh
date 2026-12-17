#!/usr/bin/env bash
# Runs a pinned CLI tool in Docker against the repository, mounted read-only.
# The same images run locally (git hooks) and in CI, so results match.
# Bump a version here and nowhere else.

set -euo pipefail

readonly GITLEAKS_IMAGE="ghcr.io/gitleaks/gitleaks:v8.30.1"
readonly TRIVY_IMAGE="aquasec/trivy:0.77.0"
readonly HADOLINT_IMAGE="hadolint/hadolint:v2.16.1"
readonly ACTIONLINT_IMAGE="rhysd/actionlint:1.7.12"

REPO_ROOT="$(git rev-parse --show-toplevel)"
readonly REPO_ROOT

# docker_tool <image> [docker run options...] -- <tool args...>
docker_tool() {
  local image="$1"
  shift
  local -a docker_opts=()
  while (($#)) && [[ "$1" != "--" ]]; do
    docker_opts+=("$1")
    shift
  done
  [[ "${1:-}" == "--" ]] && shift

  command -v docker >/dev/null 2>&1 || {
    echo "Error: Docker is required to run $image." >&2
    exit 1
  }

  docker run --rm \
    --volume "$REPO_ROOT:/repo:ro" \
    --workdir /repo \
    --env GIT_CONFIG_COUNT=1 \
    --env GIT_CONFIG_KEY_0=safe.directory \
    --env GIT_CONFIG_VALUE_0=/repo \
    ${docker_opts[@]+"${docker_opts[@]}"} \
    "$image" "$@"
}
