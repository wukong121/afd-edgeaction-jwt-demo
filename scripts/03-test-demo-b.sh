#!/usr/bin/env bash
# Run Demo B (HMAC signature verify) inside the dev container sandbox.
set -euo pipefail

IMAGE="mcr.microsoft.com/azurefrontdooredgeactions/edgeactiondev:latest"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
PROJECT="$HERE/jwtauth-hmac"

if [ ! -e /dev/kvm ]; then
  echo "❌ /dev/kvm not found. See 02-test-demo-a.sh for prerequisites."
  exit 1
fi

echo "==> Running 'edgeaction test' on Demo B inside dev container ..."
echo "    (If you see 'crypto.subtle is undefined' or similar, the runtime"
echo "     does NOT support SubtleCrypto — fall back to Demo A.)"
echo
docker run --rm -it \
  --device /dev/kvm \
  -v "$PROJECT:/workspace/jwtauth-hmac" \
  -w /workspace/jwtauth-hmac \
  "$IMAGE" \
  edgeaction test
