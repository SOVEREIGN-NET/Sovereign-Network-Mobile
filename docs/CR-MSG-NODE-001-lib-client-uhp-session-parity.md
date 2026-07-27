# Change Request — Node / lib-client: UHP persistent session handshake parity

| Field | Value |
|---|---|
| **CR ID** | MSG-NODE-001 |
| **Title** | Make `zhtp_quic_session_open` (lib-client) UHP-v2 handshake byte-compatible with production gateways (same as mobile quinn-ffi one-shot) |
| **Type** | Protocol / lib-client / node acceptance |
| **Requested by** | SovereignNetworkMobile (messaging + wallet transport) |
| **Related client CR** | MSG-CLIENT-001 (peek/ack delivery) — **orthogonal**; client already ships without this |
| **Priority** | High for real-time `/msg/inbound` push; medium for overall auth efficiency |
| **Crypto / E2E messaging** | Unchanged (envelope seal/open stays client-side). This CR is **transport handshake only**. |
| **Rewards / token APIs** | Out of scope |

---

## 1. Why (problem)

Mobile has **two** authenticated QUIC stacks:

| Path | Implementation | Used for | Status on production gateways |
|---|---|---|---|
| **A — One-shot / Quinn-FFI** | Mobile `quinn-ffi` `handshake_with_transcript` via `NativeQuic.request` | Almost all REST (`/msg/send`, `/msg/receive`, `/msg/ack`, wallets, …) | **Works** (when host/bootstrap is correct) |
| **B — Persistent session** | lib-client `zhtp_quic_session_open` → lib-network `handshake_as_initiator` / ZhtpClient connect | Intended for long-lived session + **`GET /msg/inbound` push stream** | **Often fails** |

**Failure signature (client):**

```text
QuicSession.open failed: openFailed
UHP handshake failed: Protocol error: Failed to read length prefix byte 0: connection lost
```

**Server-side interpretation (from lib-network docs):** responder rejects mid-handshake (e.g. signature/transcript mismatch); client then fails reading the next length-prefixed frame.

**Mobile impact today:**

- REST messaging works via path A + peek/ack (MSG-CLIENT-001).
- **Server-push** (`/msg/inbound`) depends on path B → `openSession` fails → client falls back to poll.
- Product cannot treat push as reliable until path B matches path A on the wire.

This CR is **not** asking the node to change deposit/ack semantics (that is server epic #2896 / R1–R4). It asks for **handshake parity** so mobile can open one long-lived UHP session and multiplex RPC + inbound streams.

---

## 2. Goal

After this CR:

1. Mobile (iOS + Android) can call lib-client **`zhtp_quic_session_open`** against a production gateway and complete UHP-v2 with the same success rate as one-shot Quinn-FFI.
2. On that session, mobile can open a long-lived stream for **`GET /api/v1/msg/inbound`** (framed envelopes as today).
3. Optional follow-on: mobile re-enables persistent session for authenticated REST (`usePersistent = true` in app) — **not required** to close this CR, but should become possible without code hacks.

**Non-goals:**

- Changing `/msg/*` HTTP/API shapes (except existing R1–R4 stack).
- Changing E2E ratchet / envelope crypto.
- Mesh multi-hop redesign.

---

## 3. Background: what mobile has already done (client-side)

So the node team does not re-solve client bugs:

| Item | Status |
|---|---|
| MSG-CLIENT-001 peek/ack + `message_id` | Done on mobile |
| Dial **bootstrap active target** (IP + SNI) for session open, not bare `DEFAULT_NODE_HOST` | Done |
| iOS one-shot auth **connection reuse** (don’t handshake every request) | Done |
| Poll `/msg/receive` when `openSession` fails | Done (fallback only) |

**Remaining blocker for first-class push is path B handshake.**

---

## 4. Technical requirements

### 4.1 Byte-identical initiator behavior

lib-client’s session-open initiator **MUST** produce a ClientHello / capabilities / transcript that the **canonical** `handshake_as_responder` on the gateway accepts.

Pinned reference (already in tree):

- `lib-network/src/protocols/quic_handshake.rs` — `create_quic_capabilities()` and comments on divergence  
- `lib-network/tests/handshake_wire_bytes_test.rs` — `capture_client_hello_bytes_for_diff`  
- Mobile Quinn-FFI: `handshake_with_transcript` + `build_capabilities()` (production-accepted path)

**Acceptance rule:**  
Wire capture of first client handshake message from:

1. Quinn-FFI one-shot (mobile production path), and  
2. lib-client `zhtp_quic_session_open`,

must be **byte-identical** for the capabilities-bearing ClientHello (or documented, reviewed diff with explicit responder acceptance tests).

Minimum capabilities envelope currently accepted by production gateways (per lib-network comment):

```text
protocols: ["quic"]
pqc_capability: Kyber1024Dilithium5
```

Any extra fields that change the signed transcript **must not** be introduced without coordinated responder updates and mobile rebuild.

### 4.2 ALPN

- Authenticated session open: **`zhtp-uhp/2`** (not `zhtp-public/1`).
- Public one-shots remain `zhtp-public/1`.

Document and test that `zhtp_quic_session_open` negotiates UHP ALPN end-to-end.

### 4.3 API surface (lib-client) — keep stable if possible

Mobile already binds:

| FFI | Role |
|---|---|
| `zhtp_quic_session_open(host, port, sni?, pin?, alpn, identity*)` | Open + full UHP |
| `zhtp_quic_session_rpc(...)` | Multiplexed request/response |
| `zhtp_quic_session_inbound_open(session, path)` | Long-lived server-push stream |
| `zhtp_quic_session_inbound_read / close` | Frame read |
| `zhtp_quic_session_close` | Teardown |

**Prefer fixing the implementation under these symbols** rather than inventing a third client API.

If a new API is required, ship it as additive and document migration; mobile will rebind.

### 4.4 Error reporting

Today mobile often sees only `openFailed` / null handle.

**Required:**

- Non-zero structured status or last-error string from session open (handshake stage: connect / ClientHello / ServerHello / finish / ALPN).
- Loggable on node when rejecting (reason: signature, capabilities, ALPN, timeout) without logging secrets.

### 4.5 Host / SNI

Session open must honor:

- dial host (often **IP** after ZDNS bootstrap)
- **SNI** = cert hostname (gateway name)

Same semantics as mobile one-shot (`x-zhtp-sni` / control-plane SNI). Regression: opening with IP as SNI when cert is hostname-bound must be tested.

---

## 5. Suggested implementation approach (node team)

Ordered for least risk:

### R1 — Prove divergence with a golden test

1. Capture ClientHello bytes from Quinn-FFI `handshake_with_transcript` (mobile or equivalent test harness).  
2. Capture ClientHello bytes from lib-client session open / `handshake_as_initiator` path used by `zhtp_quic_session_open`.  
3. Diff; file the exact field(s) that differ (capabilities CBOR, transcript labels, framing, ALPN).  
4. Land a CI test: **both initiators produce equal ClientHello** (or both complete handshake against the same in-process responder).

Reference: `lib-network/tests/handshake_wire_bytes_test.rs`.

### R2 — Align lib-client session open to golden initiator

Either:

- **Option A (preferred):** `zhtp_quic_session_open` uses the **same** initiator code path that Quinn-FFI production uses (share one Rust module; no second transcript builder), or  
- **Option B:** Change `handshake_as_initiator` / capabilities / framing until it matches golden capture and responder accepts.

Do **not** weaken responder verification to “accept both broken and fixed.”

### R3 — Integration tests against gateway (or zhtp-daemon)

Matrix:

| Case | Expect |
|---|---|
| `zhtp_quic_session_open` → UHP complete | success |
| `session_rpc` GET `/api/v1/protocol/health` or authenticated noop | 2xx |
| `session_inbound_open` `/api/v1/msg/inbound` | stream stays open ≥ 30s |
| Push one deposited envelope | frame delivered |
| Wrong SNI / wrong ALPN | clear error, no hang |

### R4 — Release + mobile native rebuild

- Publish lib-client / native artifacts mobile vendors (iOS static lib / Android `.so`).  
- Mobile re-enables push as primary; poll remains fallback for offline nodes.  
- Optional: mobile sets `usePersistent = true` for REST after soak.

---

## 6. Acceptance criteria (node / lib-client)

- [ ] Documented golden ClientHello (hex) for Quinn-FFI and lib-client match (or both handshake vs same responder in CI).  
- [ ] `zhtp_quic_session_open` succeeds against current production gateway image in CI or staging.  
- [ ] Inbound stream API works for ≥ 1 minute without reset under light load.  
- [ ] Failure modes expose stage + reason (not only null handle).  
- [ ] Dial-by-IP + SNI hostname works.  
- [ ] No regression to Quinn-FFI one-shot path (mobile REST must keep working).  
- [ ] Release notes list lib-client version mobile must pin.

---

## 7. Mobile follow-up (after this CR ships)

Owned by mobile app, **not** this CR:

1. Bump vendored lib-client / rebuild `quic_jni` + iOS libs.  
2. Soak test: two phones, push-only (poll disabled in debug) both directions.  
3. Optionally enable persistent REST transport.  
4. Keep MSG-CLIENT-001 ack path forever (deposits still need ack even with push).

---

## 8. Compatibility / rollout

| Phase | Node / lib-client | Mobile |
|---|---|---|
| Now | Broken path B | Poll + ack; push optional |
| After MSG-NODE-001 | Path B works | Rebuild natives; prefer push + ack |
| Optional | — | REST via persistent session |

No hard dependency of MSG-CLIENT-001 on this CR.  
**Push latency / real-time UX depends on this CR.**

---

## 9. Effort sketch (node)

| Task | Rough size |
|---|---|
| Golden ClientHello capture + CI diff | S–M |
| Align lib-client / initiator | M |
| Session open + inbound integration tests | M |
| Staging soak + release notes | S |
| Mobile native bump (other team) | S |

---

## 10. References (repo)

**Mobile**

- `src/services/quic.ts` — `usePersistent = false` and comment on length-prefix / handshake divergence  
- `src/services/QuicSessionManager.ts` — dials bootstrap active target + SNI  
- `ios/NativeQuicModule.swift` — Quinn-FFI one-shot + live auth reuse  
- `ios/QuicSession.swift` / Android `QuicSession.kt` — persistent session FFI  
- `docs/QUIC_DEBUG_POSTMORTEM.md` — historical UHP/QUIC issues  

**Node / libs**

- `lib-network/src/protocols/quic_handshake.rs` — initiator + capabilities warning  
- `lib-network/tests/handshake_wire_bytes_test.rs` — wire golden test  
- lib-client `zhtp_quic_session_*` FFI (session open/rpc/inbound)  
- Messaging deposit/ack stack (server epic #2896 / R1–R4) — independent  

---

## 11. One-line summary for GitHub issue title

**fix(lib-client): make `zhtp_quic_session_open` UHP handshake byte-compatible with Quinn-FFI so mobile `/msg/inbound` can stay open**

---

## 12. Suggested GitHub labels / epic linkage

- Labels: `protocol`, `lib-client`, `quic`, `mobile-blocker`, `messaging`  
- Blocks: real-time messaging push on iOS/Android  
- Related: MSG-CLIENT-001 (client peek/ack — already shipping)  
- Related: server deposit peek/ack R1–R4 (does not replace this CR)
