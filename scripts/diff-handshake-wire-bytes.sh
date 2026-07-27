#!/usr/bin/env bash
# Capture canonical (lib-network) vs quinn-ffi (mobile quic-jni) ClientHello
# wire bytes and diff them. Run from anywhere.
#
# Usage:
#   ./scripts/diff-handshake-wire-bytes.sh
#   ./scripts/diff-handshake-wire-bytes.sh --full   # diff full-caps variants only
#
# Outputs land in /tmp/zhtp-wire-capture/

set -euo pipefail

# Match quic-jni / lib-client toolchain (see build-android.sh).
export RUSTUP_TOOLCHAIN="${RUSTUP_TOOLCHAIN:-nightly}"
if [[ -f "$HOME/.cargo/env" ]]; then
  # shellcheck disable=SC1091
  source "$HOME/.cargo/env"
fi
export PATH="$HOME/.cargo/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_ROOT="$(dirname "$SCRIPT_DIR")"
TSN_ROOT="$(dirname "$MOBILE_ROOT")/The-Sovereign-Network"
QUIC_JNI="$MOBILE_ROOT/android/app/src/main/rust/quic-jni"
OUT_DIR="${OUT_DIR:-/tmp/zhtp-wire-capture}"

mkdir -p "$OUT_DIR"

extract_hex() {
  # Pull contiguous hex from "  0000: abcd..." lines into one string per line.
  sed -n 's/^  [0-9a-f]\{4\}: //p' "$1" | tr -d '\n'
}

echo "📡 Capturing canonical ClientHello (lib-network)..."
(
  cd "$TSN_ROOT"
  cargo test --profile dev-release -p lib-network \
    --test handshake_wire_bytes_test capture_client_hello_bytes_for_diff \
    -- --nocapture 2>&1
) | tee "$OUT_DIR/canonical.txt" >/dev/null

echo "📡 Capturing quinn-ffi ClientHello — full caps (hand-rolled vs core)..."
(
  cd "$QUIC_JNI"
  cargo test capture_quinn_ffi_client_hello_full_caps_for_diff \
    -- --nocapture 2>&1
) | tee "$OUT_DIR/quinn-ffi-full-caps.txt" >/dev/null

if [[ "${1:-}" != "--full" ]]; then
  echo "📡 Capturing quinn-ffi ClientHello — minimal caps (production envelope)..."
  (
    cd "$QUIC_JNI"
    cargo test capture_quinn_ffi_client_hello_minimal_caps \
      -- --nocapture 2>&1
  ) | tee "$OUT_DIR/quinn-ffi-minimal-caps.txt" >/dev/null

  echo "📡 Capturing quinn-ffi ClientHello — production inputs..."
  (
    cd "$QUIC_JNI"
    cargo test capture_quinn_ffi_client_hello_production_inputs \
      -- --nocapture 2>&1
  ) | tee "$OUT_DIR/quinn-ffi-production.txt" >/dev/null
fi

echo ""
echo "=== DIFF: canonical (core initiator) vs quinn-ffi full caps (hand-rolled) ==="
extract_hex "$OUT_DIR/canonical.txt" > "$OUT_DIR/canonical.hex"
extract_hex "$OUT_DIR/quinn-ffi-full-caps.txt" > "$OUT_DIR/quinn-ffi-full-caps.hex"

if diff -u "$OUT_DIR/canonical.hex" "$OUT_DIR/quinn-ffi-full-caps.hex" > "$OUT_DIR/diff-full-caps.txt"; then
  echo "✅ IDENTICAL — hand-rolled matches core at full capabilities."
else
  echo "❌ DIFFER — see $OUT_DIR/diff-full-caps.txt"
  # Show first differing character offset in hex strings
  python3 - <<'PY' "$OUT_DIR/canonical.hex" "$OUT_DIR/quinn-ffi-full-caps.hex" || true
import sys
a = open(sys.argv[1]).read().strip()
b = open(sys.argv[2]).read().strip()
for i, (x, y) in enumerate(zip(a, b)):
    if x != y:
        print(f"first hex char offset {i} (byte ~{i//2}): canonical={x} quinn-ffi={y}")
        break
else:
    if len(a) != len(b):
        print(f"length mismatch: canonical={len(a)//2} bytes quinn-ffi={len(b)//2} bytes")
PY
fi

echo ""
echo "Artifacts:"
echo "  $OUT_DIR/canonical.txt"
echo "  $OUT_DIR/quinn-ffi-full-caps.txt"
if [[ "${1:-}" != "--full" ]]; then
  echo "  $OUT_DIR/quinn-ffi-minimal-caps.txt"
  echo "  $OUT_DIR/quinn-ffi-production.txt"
fi
echo "  $OUT_DIR/diff-full-caps.txt"