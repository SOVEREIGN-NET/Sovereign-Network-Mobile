/**
 * GrantService — dual-auth claim + elevate client (mobile CR #2963).
 *
 * DID session stays as today (UHP / X-Zhtp-Identity). Grant second factor:
 *   1. Generate Dilithium5 grant keypair (native)
 *   2. Claim with public_key_hex only
 *   3. Elevate with exercise signatures + X-Grant-Session-Binding
 *
 * Elevated calls must reuse the **same** session binding used at elevate.
 */

import { quicRequest } from './quic';
import { nativeIdentityProvisioning } from './NativeIdentityProvisioning';
import { grantVaultService } from './GrantVaultService';
import {
  buildGrantExerciseMessage,
  GRANT_SESSION_BINDING_HEADER,
  type GrantClaimResponse,
  type GrantElevateResponse,
  type GrantRecord,
  type GrantsMeResponse,
} from '../types/grants';
import { SecureIdentityStorage } from './SecureIdentityStorage';

const BASE = '/api/v1/grants';

/** In-memory elevated session for this process. */
let elevatedBinding: string | null = null;
let elevatedExpiresAtUnix = 0;
let elevatedGrantIds: string[] = [];

function nowUnix(): number {
  return Math.floor(Date.now() / 1000);
}

/** Opaque binding preferred by server over Bearer default. */
export function generateGrantSessionBinding(): string {
  const bytes = new Uint8Array(32);
  // RN crypto.getRandomValues when available; fallback Math.random is weak but
  // only for binding uniqueness within a session, not key material.
  const g = globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => void } };
  if (g.crypto?.getRandomValues) {
    g.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

export function getActiveGrantSessionBinding(): string | null {
  if (!elevatedBinding) return null;
  if (elevatedExpiresAtUnix > 0 && nowUnix() >= elevatedExpiresAtUnix) {
    clearElevatedSession();
    return null;
  }
  return elevatedBinding;
}

export function clearElevatedSession(): void {
  elevatedBinding = null;
  elevatedExpiresAtUnix = 0;
  elevatedGrantIds = [];
}

export function isElevatedSessionActive(): boolean {
  return getActiveGrantSessionBinding() != null;
}

/** Headers for subsequent grant-elevated requests (same binding as elevate). */
export function grantElevatedHeaders(): Record<string, string> {
  const b = getActiveGrantSessionBinding();
  if (!b) return {};
  return { [GRANT_SESSION_BINDING_HEADER]: b };
}

async function requireDid(): Promise<string> {
  const did = await SecureIdentityStorage.getIdentityId();
  if (!did) {
    throw new Error('No identity — authenticate before grant operations');
  }
  // Canonical DID form for exercise message (server uses principal.did).
  if (did.startsWith('did:zhtp:')) return did;
  return `did:zhtp:${did.replace(/^did:zhtp:/, '')}`;
}

class GrantService {
  /** GET /api/v1/grants/me */
  async listMine(): Promise<GrantsMeResponse> {
    return quicRequest<GrantsMeResponse>(`${BASE}/me`, { method: 'GET' });
  }

  /**
   * Generate a **new** grant Dilithium5 keypair, store sk in grant vault,
   * claim offer with public key only.
   */
  async claimOffer(grantId: string): Promise<GrantClaimResponse> {
    const did = await requireDid();
    const kp = await nativeIdentityProvisioning.generateGrantKeypair();
    await grantVaultService.storeGrantKey(
      did,
      grantId,
      kp.publicKeyHex,
      kp.secretKeyHex,
    );

    const body = {
      grant_id: grantId,
      scheme: 'signature' as const,
      public_key_hex: kp.publicKeyHex,
    };

    try {
      return await quicRequest<GrantClaimResponse>(`${BASE}/claim`, {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (e) {
      // Claim failed — remove orphaned local key material.
      await grantVaultService.deleteGrantKey(did, grantId);
      throw e;
    }
  }

  /**
   * Claim using an already-generated public key (sk already vaulted by caller).
   */
  async claimWithPublicKey(
    grantId: string,
    publicKeyHex: string,
  ): Promise<GrantClaimResponse> {
    return quicRequest<GrantClaimResponse>(`${BASE}/claim`, {
      method: 'POST',
      body: JSON.stringify({
        grant_id: grantId,
        scheme: 'signature',
        public_key_hex: publicKeyHex,
      }),
      headers: { 'Content-Type': 'application/json' },
    });
  }

  /**
   * Elevate with exercise proofs for one or more active grants.
   * Builds exact server message and signs with grant sk (never DID sk).
   */
  async elevate(
    grantIds: string[],
    opts?: { sessionBinding?: string; ttlSecs?: number },
  ): Promise<GrantElevateResponse> {
    if (!grantIds.length) {
      throw new Error('elevate requires at least one grant_id');
    }
    const did = await requireDid();
    const sessionBinding =
      opts?.sessionBinding?.trim() || generateGrantSessionBinding();
    const signedAt = nowUnix();

    const proofs = [];
    for (const grantId of grantIds) {
      const stored = await grantVaultService.getGrantKey(did, grantId);
      if (!stored?.secretKeyHex) {
        throw new Error(
          `No grant secret key for ${grantId} — claim first (second ceremony)`,
        );
      }
      const message = buildGrantExerciseMessage(
        grantId,
        did,
        sessionBinding,
        signedAt,
      );
      const { signatureHex } =
        await nativeIdentityProvisioning.signWithGrantSecretKey({
          secretKeyHex: stored.secretKeyHex,
          message,
        });
      proofs.push({
        grant_id: grantId,
        signed_at_unix: signedAt,
        signature_hex: signatureHex,
      });
    }

    const body: Record<string, unknown> = { proofs };
    if (opts?.ttlSecs != null) body.ttl_secs = opts.ttlSecs;

    const resp = await quicRequest<GrantElevateResponse>(`${BASE}/elevate`, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: {
        'Content-Type': 'application/json',
        [GRANT_SESSION_BINDING_HEADER]: sessionBinding,
      },
    });

    elevatedBinding = sessionBinding;
    elevatedGrantIds = [...grantIds];
    elevatedExpiresAtUnix =
      typeof resp.expires_at_unix === 'number'
        ? resp.expires_at_unix
        : nowUnix() + 15 * 60;

    return resp;
  }

  /**
   * Authenticated request that **requires** an elevated grant session.
   * Attaches X-Grant-Session-Binding; does not fall back to DID-only.
   */
  async elevatedRequest<T>(
    path: string,
    options: {
      method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
      body?: string;
      headers?: Record<string, string>;
    } = {},
  ): Promise<T> {
    const binding = getActiveGrantSessionBinding();
    if (!binding) {
      throw new Error(
        'No elevated grant session — call elevate() first (second ceremony)',
      );
    }
    return quicRequest<T>(path, {
      method: options.method ?? 'GET',
      body: options.body,
      headers: {
        ...options.headers,
        [GRANT_SESSION_BINDING_HEADER]: binding,
      },
    });
  }

  getElevatedGrantIds(): string[] {
    return [...elevatedGrantIds];
  }

  /** Offered grants that still need claim. */
  filterOffered(grants: GrantRecord[]): GrantRecord[] {
    return grants.filter(g => g.status === 'offered' && !g.revoked);
  }

  /** Active grants (claimed). */
  filterActive(grants: GrantRecord[]): GrantRecord[] {
    return grants.filter(g => g.status === 'active' && !g.revoked);
  }
}

export const grantService = new GrantService();
export default grantService;
