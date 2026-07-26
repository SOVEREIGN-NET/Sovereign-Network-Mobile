/**
 * Grant key vault — stores Dilithium5 grant **secret** material outside the
 * DID / wallet keystore (mobile CR #2963 custody rules).
 *
 * Keys are scoped by identity DID + grant_id. Uses react-native-keychain /
 * native secure storage when available — never SecureIdentityStorage /
 * user_private_key.json.
 */

import * as Keychain from 'react-native-keychain';
import { NativeModules } from 'react-native';

const SERVICE_PREFIX = 'SovnGrantVault';

type StoredGrantKey = {
  grantId: string;
  publicKeyHex: string;
  secretKeyHex: string;
  createdAtUnix: number;
};

function serviceKey(did: string, grantId: string): string {
  // Keychain service names should stay reasonably short; hash-ish collapse.
  const d = did.replace(/[^a-zA-Z0-9]/g, '').slice(-32);
  const g = grantId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return `${SERVICE_PREFIX}:${d}:${g}`;
}

class GrantVaultService {
  private memory = new Map<string, StoredGrantKey>();
  private nativeModule: {
    storeSecureString?: (key: string, value: string) => Promise<boolean>;
    getSecureString?: (key: string) => Promise<string | null>;
    deleteSecureString?: (key: string) => Promise<boolean>;
  } | null;

  constructor() {
    this.nativeModule = NativeModules.WalletKeychain ?? null;
  }

  private memKey(did: string, grantId: string): string {
    return `${did}|${grantId}`;
  }

  /**
   * Persist grant key material. Secret never goes through DID keystore APIs.
   */
  async storeGrantKey(
    did: string,
    grantId: string,
    publicKeyHex: string,
    secretKeyHex: string,
  ): Promise<void> {
    const payload: StoredGrantKey = {
      grantId,
      publicKeyHex,
      secretKeyHex,
      createdAtUnix: Math.floor(Date.now() / 1000),
    };
    const json = JSON.stringify(payload);
    const key = serviceKey(did, grantId);
    this.memory.set(this.memKey(did, grantId), payload);

    if (this.nativeModule?.storeSecureString) {
      await this.nativeModule.storeSecureString(key, json);
      return;
    }

    await Keychain.setGenericPassword('grant', json, {
      service: key,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      securityLevel: Keychain.SECURITY_LEVEL.SECURE_HARDWARE,
    });
  }

  async getGrantKey(
    did: string,
    grantId: string,
  ): Promise<StoredGrantKey | null> {
    const mk = this.memKey(did, grantId);
    const hit = this.memory.get(mk);
    if (hit) return hit;

    const key = serviceKey(did, grantId);
    try {
      if (this.nativeModule?.getSecureString) {
        const raw = await this.nativeModule.getSecureString(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as StoredGrantKey;
        this.memory.set(mk, parsed);
        return parsed;
      }
      const creds = await Keychain.getGenericPassword({ service: key });
      if (!creds || !creds.password) return null;
      const parsed = JSON.parse(creds.password) as StoredGrantKey;
      this.memory.set(mk, parsed);
      return parsed;
    } catch {
      return null;
    }
  }

  async deleteGrantKey(did: string, grantId: string): Promise<void> {
    this.memory.delete(this.memKey(did, grantId));
    const key = serviceKey(did, grantId);
    try {
      if (this.nativeModule?.deleteSecureString) {
        await this.nativeModule.deleteSecureString(key);
      }
      await Keychain.resetGenericPassword({ service: key });
    } catch {
      // best-effort
    }
  }
}

export const grantVaultService = new GrantVaultService();
export type { StoredGrantKey };
