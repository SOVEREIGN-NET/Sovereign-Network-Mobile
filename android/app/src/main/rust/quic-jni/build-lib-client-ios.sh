#!/usr/bin/env bash
# Convenience wrapper: you are in quic-jni/; the real script lives at repo root.
# Usage (from this directory): ./build-lib-client-ios.sh
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../../.." && pwd)"
exec "$ROOT/scripts/build-lib-client-ios.sh" "$@"
