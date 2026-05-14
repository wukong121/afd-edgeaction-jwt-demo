#!/usr/bin/env bash
# Run Demo A inside the official dev container sandbox.
# Requires: Linux + KVM (/dev/kvm), or WSL2 with KVM enabled.
set -euo pipefail

IMAGE="mcr.microsoft.com/azurefrontdooredgeactions/edgeactiondev:latest"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
PROJECT="$HERE/jwtauth"

if [ ! -e /dev/kvm ]; then
  echo "❌ /dev/kvm not found."
  echo "   Edge Actions sandbox requires KVM. On Linux: install qemu-kvm and add yourself to the kvm group."
  echo "   On macOS: not supported (use a Linux VM or Codespaces)."
  echo "   On Windows: use WSL2 with nested virtualization."
  exit 1
fi

echo "==> Running 'edgeaction test' on Demo A inside dev container ..."
docker run --rm -it \
  --device /dev/kvm \
  -v "$PROJECT:/workspace/jwtauth" \
  -w /workspace/jwtauth \
  "$IMAGE" \
  edgeaction test
