/**
 * Dual-auth grants — client types for /api/v1/grants/* (mobile CR #2963).
 *
 * Grant Dilithium5 keys are separate from DID/wallet keys. Secret material
 * must never enter the DID keystore / user_private_key.json.
 */

export type GrantStatus =
  | 'requested'
  | 'offered'
  | 'active'
  | 'revoked'
  | 'expired'
  | 'lapsed';

export type GrantClass =
  | 'node_operate'
  | 'ops'
  | 'audit_read'
  | 'vote_governance'
  | 'delegate_spend'
  | 'custom';

export type IssuerKind = 'council' | 'protocol';

export interface GrantRecord {
  id: string;
  grantee_did: string;
  issuer_did: string;
  issuer_kind: IssuerKind | string;
  class: GrantClass | string;
  domains: string[];
  operations: string[];
  status: GrantStatus | string;
  expires_at_unix?: number | null;
  unclaimed_ttl_unix?: number | null;
  scope?: string | null;
  claimed_at_unix?: number | null;
  revoked?: boolean;
  has_auth?: boolean;
}

export interface GrantsMeResponse {
  grantee_did: string;
  grants: GrantRecord[];
}

export interface GrantClaimRequest {
  grant_id: string;
  scheme: 'signature';
  /** Hex Dilithium5 public key (2592 bytes = 5184 hex chars). */
  public_key_hex: string;
}

export interface GrantClaimResponse {
  status: string;
  grant: GrantRecord;
}

export interface GrantElevateProof {
  grant_id: string;
  signed_at_unix: number;
  signature_hex: string;
}

export interface GrantElevateRequest {
  proofs: GrantElevateProof[];
  ttl_secs?: number;
}

export interface GrantElevateResponse {
  status?: string;
  expires_at_unix?: number;
  elevated?: boolean;
  [key: string]: unknown;
}

/** Dilithium5 sizes (must match server / crystals-dilithium). */
export const DILITHIUM5_PUBLIC_KEY_BYTES = 2592;
export const DILITHIUM5_SECRET_KEY_BYTES = 4864;
export const DILITHIUM5_SIGNATURE_BYTES = 4595;

export const GRANT_SESSION_BINDING_HEADER = 'X-Grant-Session-Binding';

/**
 * Exact UTF-8 exercise message the server verifies (lib-access-control).
 * `zhtp-grant-exercise|v1|{grant_id}|{grantee_did}|{session_binding}|{signed_at_unix}`
 */
export function buildGrantExerciseMessage(
  grantId: string,
  granteeDid: string,
  sessionBinding: string,
  signedAtUnix: number,
): string {
  return `zhtp-grant-exercise|v1|${grantId}|${granteeDid}|${sessionBinding}|${signedAtUnix}`;
}
