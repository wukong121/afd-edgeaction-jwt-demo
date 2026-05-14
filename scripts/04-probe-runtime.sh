#!/usr/bin/env bash
# Probe what JS APIs the Edge Actions runtime actually exposes.
# Creates a tiny edge action that introspects globalThis and reports back.
set -euo pipefail

IMAGE="mcr.microsoft.com/azurefrontdooredgeactions/edgeactiondev:latest"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
PROBE_DIR="$HERE/.probe"

if [ ! -e /dev/kvm ]; then
  echo "❌ /dev/kvm not found — cannot run probe. See 02-test-demo-a.sh."
  exit 1
fi

mkdir -p "$PROBE_DIR"
cat > "$PROBE_DIR/edge_action.js" <<'EOF'
function handler(event) {
    var apis = {
        atob:          typeof atob,
        btoa:          typeof btoa,
        TextEncoder:   typeof TextEncoder,
        TextDecoder:   typeof TextDecoder,
        crypto:        typeof crypto,
        crypto_subtle: (typeof crypto !== 'undefined' && crypto && typeof crypto.subtle) || 'undefined',
        fetch:         typeof fetch,
        URL:           typeof URL,
        Date:          typeof Date,
        JSON:          typeof JSON,
        Promise:       typeof Promise,
        async_support: 'check_handler_below'
    };
    event.response.response_code = 200;
    event.response.headers['content-type'] = 'application/json';
    event.response.body = JSON.stringify(apis, null, 2);
    return event;
}
EOF

cat > "$PROBE_DIR/edge_actions.d.ts" <<'EOF'
export type EdgeActionEvent = { request: any; response: any; origin_data: any; hook_point: number; context: any; origin: any; };
EOF

cat > "$PROBE_DIR/jsconfig.json" <<'EOF'
{ "compilerOptions": { "checkJs": true, "strict": false } }
EOF

cat > "$PROBE_DIR/test_cases.json" <<'TESTEOF'
{
  "test_cases": [{
    "test_name": "probe_apis",
    "input": {
      "request": {"uri": "/", "method": "GET", "query_string": "", "headers": {"host": "x"}, "body": ""},
      "origin_data": [], "response": {"response_code": 0, "headers": {}, "body": "", "set_cookie_headers": []},
      "hook_point": 0, "context": {}, "origin": {"id": 0, "host": "", "http_port": 0, "https_port": 0}
    },
    "expected": {
      "request": {"uri": "/", "method": "GET", "query_string": "", "headers": {"host": "x"}, "body": ""},
      "origin_data": [], "response": {"response_code": 200, "headers": {"content-type": "application/json"}, "body": "{\n  \"atob\": \"undefined\",\n  \"btoa\": \"undefined\",\n  \"TextEncoder\": \"undefined\",\n  \"TextDecoder\": \"undefined\",\n  \"crypto\": \"undefined\",\n  \"crypto_subtle\": \"undefined\",\n  \"fetch\": \"undefined\",\n  \"URL\": \"undefined\",\n  \"Date\": \"function\",\n  \"JSON\": \"object\",\n  \"Promise\": \"function\",\n  \"async_support\": \"check_handler_below\"\n}", "set_cookie_headers": []},
      "hook_point": 0, "context": {}, "origin": {"id": 0, "host": "", "http_port": 0, "https_port": 0}
    }
  }]
}
TESTEOF

echo "==> Running probe in dev container sandbox ..."
docker run --rm -it \
  --device /dev/kvm \
  -v "$PROBE_DIR:/workspace/probe" \
  -w /workspace/probe \
  "$IMAGE" \
  edgeaction test

echo
echo "==> Look at the response body — keys with value 'undefined' are NOT supported."
echo "    If crypto_subtle = 'undefined', do not use Demo B; use Demo A + APIM/origin signature check."
