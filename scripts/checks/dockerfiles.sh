#!/usr/bin/env bash

set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/../lib/docker-tool.sh"

dockerfiles=()
while IFS= read -r file; do
  dockerfiles+=("$file")
done < <(git -C "$REPO_ROOT" ls-files --cached --others --exclude-standard '*Dockerfile' '*Dockerfile.*')

if ((${#dockerfiles[@]} == 0)); then
  echo "hadolint: no Dockerfiles found, skipping."
  exit 0
fi

docker_tool "$HADOLINT_IMAGE" -- hadolint "${dockerfiles[@]}"
