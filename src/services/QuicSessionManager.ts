/**
 * QuicSessionManager — singleton that owns one persistent
 * authenticated QUIC session per signed-in identity.
 *
 * Lifecycle:
 *   - `bindIdentity(did)` is called by AuthContext when the
 *     signed-in identity changes.
 *   - The first `getSession()` after that opens (lazily) the
 *     session against the **bootstrap active target** (same host/port
 *     as REST via NetworkBootstrap), identified to the server via
 *     the in-memory Identity resolved through the platform store.
 *   - `bindIdentity(null)` on sign-out closes the live session.
 *
 * One identity → one session. Concurrent callers share the same
 * `Promise<string>` while the open is in flight. Subsequent
 * `getSession()` calls resolve to the cached session ID.
 *
 * Host note: must NOT use bare DEFAULT_NODE_HOST when bootstrap has
 * selected a gateway IP + SNI — that dual-host bug left push dialing
 * a different node than REST and produced openFailed storms.
 */

import {
  isNativeQuicSessionAvailable,
  NativeQuicSession,
  QuicAlpn,
} from './NativeQuicSession';
import { DEFAULT_NODE_HOST, DEFAULT_NODE_PORT } from '../config';
import { getActiveTarget } from './NetworkBootstrap';

type Did = string;

let boundDid: Did | null = null;
let liveSessionId: string | null = null;
let inFlight: Promise<string> | null = null;
/** Host:port we opened against — invalidate if bootstrap retargets. */
let liveDialKey: string | null = null;

function currentDial(): { host: string; port: number; sni: string; key: string } {
  const active = getActiveTarget();
  const host = active.host || DEFAULT_NODE_HOST;
  const port = active.port || DEFAULT_NODE_PORT;
  const sni = active.sni || host;
  return { host, port, sni, key: `${host}:${port}` };
}

/**
 * Tell the manager which identity is currently signed in. If the DID
 * changed (including null), any cached session is torn down so the
 * next `getSession()` opens a fresh one against the new identity.
 */
export function bindIdentity(did: Did | null): void {
  const next = did && did.length > 0 ? did : null;
  if (next === boundDid) return;
  boundDid = next;
  if (liveSessionId) {
    try {
      NativeQuicSession.closeSession(liveSessionId);
    } catch (e) {
      console.warn('[QuicSessionManager] closeSession on rebind failed:', e);
    }
    liveSessionId = null;
  }
  liveDialKey = null;
  inFlight = null;
}

/**
 * Resolve the currently-cached session ID, opening one on demand.
 * Throws if the bridge isn't available on the platform or if no
 * identity is bound.
 */
export async function getSession(): Promise<string> {
  if (!isNativeQuicSessionAvailable) {
    throw new Error('NativeQuicSession bridge not registered');
  }
  if (!boundDid) {
    throw new Error('QuicSessionManager: no identity bound');
  }

  const dial = currentDial();

  // Bootstrap retargeted after we opened — drop stale session.
  if (liveSessionId && liveDialKey && liveDialKey !== dial.key) {
    console.log(
      '[QuicSessionManager] active target changed ' +
        liveDialKey +
        ' → ' +
        dial.key +
        '; dropping session',
    );
    dropSession();
  }

  if (liveSessionId) return liveSessionId;
  if (inFlight) return inFlight;

  const did = boundDid;
  const dialSnapshot = dial;
  inFlight = (async () => {
    // Empty string for spki — RN iOS bridge rejects NSNull; FFI ignores pin.
    try {
      console.log(
        '[QuicSessionManager] openSession host=' +
          dialSnapshot.host +
          ' port=' +
          dialSnapshot.port +
          ' sni=' +
          dialSnapshot.sni,
      );
      const id = await NativeQuicSession.openSession(
        did,
        dialSnapshot.host,
        dialSnapshot.port,
        QuicAlpn.Uhp,
        dialSnapshot.sni,
        '',
      );
      // Race-guard: only cache if the identity / target hasn't changed
      // under us while the open was in flight.
      if (boundDid !== did) {
        try {
          NativeQuicSession.closeSession(id);
        } catch {
          /* best-effort */
        }
        throw new Error('QuicSessionManager: identity changed mid-open');
      }
      const now = currentDial();
      if (now.key !== dialSnapshot.key) {
        try {
          NativeQuicSession.closeSession(id);
        } catch {
          /* best-effort */
        }
        throw new Error('QuicSessionManager: active target changed mid-open');
      }
      liveSessionId = id;
      liveDialKey = dialSnapshot.key;
      return id;
    } catch (e) {
      liveSessionId = null;
      liveDialKey = null;
      throw e;
    }
  })();

  try {
    return await inFlight;
  } finally {
    inFlight = null;
  }
}

/**
 * Drop the live session unconditionally — used by the transport
 * desync recovery path. The next `getSession()` will reopen.
 */
export function dropSession(): void {
  if (liveSessionId) {
    try {
      NativeQuicSession.closeSession(liveSessionId);
    } catch {
      /* best-effort */
    }
    liveSessionId = null;
  }
  liveDialKey = null;
  inFlight = null;
}

/** True once a session is open for the bound identity. */
export function hasLiveSession(): boolean {
  return liveSessionId !== null;
}
