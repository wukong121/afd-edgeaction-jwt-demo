#!/usr/bin/env bash
# Pull the official Azure Front Door Edge Actions dev container image.
set -euo pipefail

IMAGE="mcr.microsoft.com/azurefrontdooredgeactions/edgeactiondev:latest"

echo "==> Pulling $IMAGE (about 1.5 GB) ..."
docker pull "$IMAGE"

echo
echo "==> Image info:"
docker image inspect "$IMAGE" --format '{{.RepoTags}}  {{.Size}} bytes  {{.Created}}'

echo
echo "==> Done. Next: bash scripts/04-probe-runtime.sh"
