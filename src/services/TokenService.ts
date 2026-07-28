/**
 * Token / Asset Service
 *
 * Discovery & portfolio reads (SA-8) prefer `/api/v1/assets/*`, with fallback
 * to legacy `/api/v1/token/*` for nodes that have not rolled the assets bulk
 * routes yet. Mutations (mint / transfer / nonce / burn / create) stay on
 * `/api/v1/token/*` until their own migration (create → assets/launch needs
 * a native AssetLaunch signer — not available yet).
 *
 * Balance and list items dual-write `token_id` + `asset_id`; always resolve
 * via {@link resolveAssetId}.
 */

import { quicRequest, publicQuicRequest } from './quic';
import { nativeIdentityProvisioning } from './NativeIdentityProvisioning';
import { validateAtomsString } from '../utils/tokenUnits';
import assetService, {
  type AssetLaunchRequest,
  type AssetLaunchResponse,
} from './AssetService';
import {
  resolveAssetId,
  type TokenCreateRequest,
  type TokenCreateResponse,
  type TokenMintRequest,
  type TokenMintResponse,
  type TokenTransferRequest,
  type TokenTransferResponse,
  type TokenBurnRequest,
  type TokenBurnResponse,
  type SovTransferRequest,
  type SovTransferResponse,
  type TokenInfoResponse,
  type TokenBalanceResponse,
  type TokenListResponse,
} from '../types/token';

/**
 * Coerce a caller-supplied amount (string | number | bigint) into a
 * validated u128 atoms STRING suitable for the native signing bridges.
 *
 * This is the one-and-only amount sanitizer for this service. Every
 * `amount` field passed to a native signer goes through here so the
 * bridges never have to guess the shape and never see a lossy JS Number
 * for values > 2^53.
 */
function coerceAmountAtoms(amount: string | number | bigint): string {
  if (typeof amount === 'bigint') return validateAtomsString(amount.toString());
  if (typeof amount === 'number') {
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error(`coerceAmountAtoms: invalid number ${amount}`);
    }
    // Only safe if amount is an integer within Number.MAX_SAFE_INTEGER.
    // Callers must switch to a decimal string for anything larger (e.g.
    // 18-decimal SOV atoms). This guard makes the silent-overflow bug
    // that cost us 1000 SOV → 3.87 SOV impossible to reintroduce.
    if (!Number.isInteger(amount) || amount > Number.MAX_SAFE_INTEGER) {
      throw new Error(
        `coerceAmountAtoms: number ${amount} is not a safe integer — pass the atoms as a decimal string instead`,
      );
    }
    return validateAtomsString(amount.toString());
  }
  return validateAtomsString(amount);
}

const normalizeDIDToAddress = (did: string): string => {
  if (did.startsWith('did:zhtp:')) {
    return did.substring('did:zhtp:'.length);
  }
  return did;
};

/**
 * Normalize a raw atoms value from the node into a canonical decimal string.
 *
 * The node now returns u128 balances as JSON strings (e.g. "5000000000000000000000")
 * to avoid Number precision loss. This helper accepts string | number | null | undefined
 * for defensive parsing during the migration and always returns a clean integer string.
 *
 * Returns "0" for null/undefined/empty. Throws on non-integer or negative input.
 */
const parseAtoms = (v: unknown): string => {
  if (v == null || v === '') return '0';
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v < 0) {
      throw new Error(`parseAtoms: invalid numeric atoms value ${v}`);
    }
    return BigInt(Math.trunc(v)).toString();
  }
  if (typeof v === 'string') {
    const trimmed = v.trim();
    if (!/^\d+$/.test(trimmed)) {
      throw new Error(`parseAtoms: non-integer atoms string "${v}"`);
    }
    return BigInt(trimmed).toString();
  }
  throw new Error(`parseAtoms: unsupported atoms type ${typeof v}`);
};

const parseAtomsOrNull = (v: unknown): string | null => {
  if (v == null) return null;
  return parseAtoms(v);
};

/** Raw balance payload from either assets or legacy token endpoints. */
type RawBalance = {
  asset_id?: string;
  token_id?: string;
  balance?: unknown;
  decimals?: number;
  symbol?: string;
  name?: string;
  is_creator?: boolean;
};

/** Raw list item from GET /assets or GET /token/list. */
type RawListItem = {
  asset_id?: string;
  token_id?: string;
  name?: string;
  symbol?: string;
  decimals?: number;
  total_supply?: unknown;
};

/** Raw detail from GET /assets/{id} or GET /token/{id}. */
type RawTokenInfo = {
  asset_id?: string;
  token_id?: string;
  name?: string;
  symbol?: string;
  decimals?: number;
  total_supply?: unknown;
  max_supply?: unknown;
  creator?: string;
  creator_key_id?: string;
  is_deflationary?: boolean;
  created_at_block?: number | null;
  launched_at_height?: number | null;
};

const normalizeBalance = (b: RawBalance): TokenBalanceResponse => {
  const id = resolveAssetId(b);
  return {
    token_id: id,
    asset_id: id || undefined,
    balance: parseAtoms(b.balance),
    decimals: b.decimals as number,
    symbol: b.symbol ?? '',
    name: b.name ?? '',
    is_creator: b.is_creator,
  };
};

const normalizeListItem = (t: RawListItem): TokenListItem => {
  const id = resolveAssetId(t);
  return {
    token_id: id,
    asset_id: id || undefined,
    name: t.name ?? '',
    symbol: t.symbol ?? '',
    decimals: t.decimals as number,
    total_supply: parseAtoms(t.total_supply),
  };
};

const normalizeTokenInfo = (t: RawTokenInfo): TokenInfoResponse => {
  const id = resolveAssetId(t);
  const height = t.created_at_block ?? t.launched_at_height ?? 0;
  return {
    token_id: id,
    asset_id: id || undefined,
    name: t.name ?? '',
    symbol: t.symbol ?? '',
    decimals: t.decimals as number,
    total_supply: parseAtoms(t.total_supply),
    max_supply: parseAtomsOrNull(t.max_supply),
    creator: t.creator ?? t.creator_key_id ?? '',
    is_deflationary: t.is_deflationary ?? false,
    created_at_block: typeof height === 'number' ? height : 0,
  };
};

const normalizeCreateResponse = (data: TokenCreateResponse): TokenCreateResponse => {
  const id = resolveAssetId(data);
  return {
    ...data,
    token_id: id || data.token_id,
    asset_id: id || data.asset_id,
  };
};

/**
 * Prefer the assets path; fall back to the legacy token path when the node
 * does not yet expose the SA-8 successor (or returns an error on it).
 * Once every production node is past Sunset and hard removal, delete the
 * legacy branch.
 */
async function assetsThenLegacy<T>(
  label: string,
  assetsCall: () => Promise<T>,
  legacyCall: () => Promise<T>,
): Promise<T> {
  try {
    return await assetsCall();
  } catch (err) {
    console.warn(
      `[TokenService] ${label}: assets path failed, falling back to legacy token path:`,
      err,
    );
    return legacyCall();
  }
}

class TokenService {
  /** GET /api/v1/token/nonce/{token_id}/{address} - for all tokens including SOV */
  async getTokenNonce(tokenId: string, address: string): Promise<number> {
    console.log(
      '[TokenService] Fetching nonce for token:',
      tokenId,
      'address:',
      address,
    );
    const data = await quicRequest<{ nonce: number }>(
      `/api/v1/token/nonce/${tokenId}/${address}`,
    );
    console.log('[TokenService] Nonce retrieved:', data.nonce);
    return data.nonce;
  }

  /**
   * Create New path (DAO M1): real on-chain AssetLaunch via /api/v1/assets/launch.
   * Legacy TokenCreation is rejected by the node; do not call /api/v1/token/create.
   */
  async createToken(request: TokenCreateRequest): Promise<TokenCreateResponse> {
    console.log(
      '[TokenService] Launching sovereign asset (AssetLaunch):',
      request.name,
    );
    const launch: AssetLaunchRequest = {
      name: request.name,
      symbol: request.symbol,
      initialSupplyWhole: request.initial_supply,
      decimals: request.decimals ?? 18,
      daoClass: 0,
      chainId: 2,
      enforceDaoLaunchConstraints: true,
    };
    const data: AssetLaunchResponse = await assetService.launchAsset(launch);
    const response: TokenCreateResponse = {
      success: data.success !== false,
      token_id: data.asset_id || data.token_id || '',
      name: data.name || request.name,
      symbol: data.symbol || request.symbol,
      initial_supply: String(request.initial_supply),
      decimals: request.decimals ?? 18,
      treasury_allocation_bps: 2000,
      treasury_recipient: '',
      creator_allocation: String(data.creator_allocation || '0'),
      treasury_allocation: String(data.treasury_allocation || '0'),
      tx_status: data.tx_status || 'submitted_to_mempool',
    };
    console.log(
      '[TokenService] Asset launched:',
      response.token_id,
      data.share_link || '',
    );
    return response;
  }

  /** POST /api/v1/token/mint — creator only, Dilithium-signed */
  async mintToken(request: TokenMintRequest): Promise<TokenMintResponse> {
    console.log('[TokenService] Minting tokens for:', request.token_id);
    const signingResult =
      await nativeIdentityProvisioning.signTokenMintTransaction({
        tokenId: request.token_id,
        amount: coerceAmountAtoms(request.amount),
        recipientDid: normalizeDIDToAddress(request.to),
      });
    console.log(
      '[TokenService] Mint transaction signed, hex length:',
      signingResult.signed_tx.length,
    );

    const data = await quicRequest<TokenMintResponse>('/api/v1/token/mint', {
      method: 'POST',
      body: JSON.stringify({ signed_tx: signingResult.signed_tx }),
    });
    console.log('[TokenService] Tokens minted:', data.amount_minted);
    return data;
  }

  /**
   * POST /api/v1/token/transfer — legacy identity-key sender path.
   *
   * Only useful for tokens whose balance lives at the identity key_id.
   * For tokens held at wallet_id (e.g. CBE), call `transferTokenFromWallet`
   * which signs with an explicit `fromWalletId`.
   *
   * If `request.from` is provided, the sender address is used for the nonce
   * lookup. Otherwise falls back to the *recipient* address — that fallback
   * is almost certainly wrong for real transfers and remains only for legacy
   * callers that haven't been migrated.
   */
  async transferToken(
    request: TokenTransferRequest,
  ): Promise<TokenTransferResponse> {
    console.log('[TokenService] Transferring tokens to:', request.to);

    const senderForNonce = request.from
      ? normalizeDIDToAddress(request.from)
      : normalizeDIDToAddress(request.to);
    if (!request.from) {
      console.warn(
        '[TokenService] transferToken called without `from` — nonce lookup will target the recipient. This path is only correct for identity-key tokens.',
      );
    }
    const nonce =
      request.nonce ?? (await this.getTokenNonce(request.token_id, senderForNonce));
    console.log('[TokenService] Using nonce:', nonce);

    const signingResult =
      await nativeIdentityProvisioning.signTokenTransferTransaction({
        tokenId: request.token_id,
        toAddress: normalizeDIDToAddress(request.to),
        amount: coerceAmountAtoms(request.amount),
        nonce: nonce,
      });
    console.log(
      '[TokenService] Transfer transaction signed, hex length:',
      signingResult.signed_tx.length,
    );

    const data = await quicRequest<TokenTransferResponse>(
      '/api/v1/token/transfer',
      {
        method: 'POST',
        body: JSON.stringify({ signed_tx: signingResult.signed_tx }),
      },
    );
    console.log('[TokenService] Transfer successful');
    return data;
  }

  /**
   * POST /api/v1/token/transfer — wallet_id sender path.
   *
   * Use this for CBE and any token whose balance lives at `wallet_id` rather
   * than the identity key. The signed transaction carries an explicit
   * `from_wallet_id`, mirroring `transferSov` but parameterized by token.
   *
   * Nonce is fetched against (tokenId, fromWalletId) — the *sender*, not the
   * recipient, which is the common footgun of the legacy `transferToken`.
   */
  async transferTokenFromWallet(request: {
    token_id: string;
    from_wallet_id: string;
    to_wallet_id: string;
    amount: string | number;
    chain_id?: number;
  }): Promise<TokenTransferResponse> {
    console.log(
      '[TokenService] Transferring token from wallet:',
      request.from_wallet_id,
      '->',
      request.to_wallet_id,
      'token:',
      request.token_id,
    );

    const nonce = await this.getTokenNonce(
      request.token_id,
      request.from_wallet_id,
    );
    console.log('[TokenService] Fresh nonce from server:', nonce);

    const signingResult =
      await nativeIdentityProvisioning.signTokenWalletTransferTransaction({
        tokenId: request.token_id,
        fromWalletId: request.from_wallet_id,
        toWalletId: request.to_wallet_id,
        amount: coerceAmountAtoms(request.amount),
        nonce,
        chainId: request.chain_id,
      });
    console.log(
      '[TokenService] Token wallet transfer signed, hex length:',
      signingResult.signed_tx.length,
    );

    const data = await quicRequest<TokenTransferResponse>(
      '/api/v1/token/transfer',
      {
        method: 'POST',
        body: JSON.stringify({ signed_tx: signingResult.signed_tx }),
      },
    );
    console.log('[TokenService] Token wallet transfer successful');
    return data;
  }

  /** POST /api/v1/token/transfer — SOV wallet-to-wallet, Dilithium-signed */
  async transferSov(request: SovTransferRequest): Promise<SovTransferResponse> {
    console.log(
      '[TokenService] Transferring SOV:',
      request.from_wallet_id,
      '->',
      request.to_wallet_id,
    );
    console.log('[TokenService] SOV token_id:', request.token_id);

    // FORCE fresh nonce fetch - ignore any cached/nonce parameter
    console.log(
      '[TokenService] FORCE FETCHING nonce for token_id:',
      request.token_id,
      'wallet:',
      request.from_wallet_id,
    );
    const nonce = await this.getTokenNonce(
      request.token_id,
      request.from_wallet_id,
    );
    console.log('[TokenService] FRESH nonce from server:', nonce);

    console.log(
      '[TokenService] >>> USING NONCE FOR TX:',
      nonce,
      'type:',
      typeof nonce,
    );
    console.log(
      '[TokenService] >>> CALLING native signSovWalletTransferTransaction...',
    );
    const atomsStr = coerceAmountAtoms(request.amount);
    console.log('[TokenService] >>> PARAMS:', {
      fromWalletId: request.from_wallet_id,
      toWalletId: request.to_wallet_id,
      amount: atomsStr,
      nonce: nonce,
    });

    const signingResult =
      await nativeIdentityProvisioning.signSovWalletTransferTransaction({
        fromWalletId: request.from_wallet_id,
        toWalletId: request.to_wallet_id,
        amount: atomsStr,
        nonce: nonce,
      });
    console.log(
      '[TokenService] SOV transfer transaction signed, hex length:',
      signingResult.signed_tx.length,
    );
    console.log(
      '[TokenService] SOV transfer signed_tx first 64 chars:',
      signingResult.signed_tx.substring(0, 64),
    );

    const data = await quicRequest<SovTransferResponse>(
      '/api/v1/token/transfer',
      {
        method: 'POST',
        body: JSON.stringify({ signed_tx: signingResult.signed_tx }),
      },
    );
    console.log('[TokenService] SOV transfer response:', JSON.stringify(data));
    console.log('[TokenService] SOV transfer tx_hash:', (data as any).tx_hash);
    console.log('[TokenService] SOV transfer successful');
    return data;
  }

  /** GET /api/v1/assets/{id} (fallback: /api/v1/token/{id}) */
  async getTokenInfo(tokenId: string): Promise<TokenInfoResponse> {
    console.log('[TokenService] Fetching asset/token info:', tokenId);
    const data = await assetsThenLegacy(
      'getTokenInfo',
      () => quicRequest<RawTokenInfo>(`/api/v1/assets/${tokenId}`),
      () => quicRequest<RawTokenInfo>(`/api/v1/token/${tokenId}`),
    );
    const normalized = normalizeTokenInfo(data);
    console.log('[TokenService] Info retrieved:', normalized.name);
    return normalized;
  }

  /** GET /api/v1/assets/{id}/balances/{address} (fallback: /token/{id}/balance/{address}) */
  async getTokenBalance(
    tokenId: string,
    address: string,
  ): Promise<TokenBalanceResponse> {
    console.log('[TokenService] Fetching balance for:', address, 'asset:', tokenId);
    const data = await assetsThenLegacy(
      'getTokenBalance',
      () =>
        quicRequest<RawBalance>(
          `/api/v1/assets/${tokenId}/balances/${address}`,
        ),
      () =>
        quicRequest<RawBalance>(
          `/api/v1/token/${tokenId}/balance/${address}`,
        ),
    );
    const normalized = normalizeBalance(data);
    console.log('[TokenService] Balance retrieved:', normalized.balance);
    return normalized;
  }

  /** GET /api/v1/assets (fallback: /api/v1/token/list) */
  async listTokens(): Promise<TokenListResponse> {
    console.log('[TokenService] Fetching asset/token list');
    const mapped = await assetsThenLegacy(
      'listTokens',
      async () => {
        const data = await quicRequest<{
          assets?: RawListItem[];
          tokens?: RawListItem[];
          count?: number;
        }>('/api/v1/assets');
        const items = data.assets ?? data.tokens ?? [];
        return {
          tokens: items.map(normalizeListItem),
          count: data.count ?? items.length,
        };
      },
      async () => {
        const data = await quicRequest<{
          tokens?: RawListItem[];
          count?: number;
        }>('/api/v1/token/list');
        const items = data.tokens ?? [];
        return {
          tokens: items.map(normalizeListItem),
          count: data.count ?? items.length,
        };
      },
    );
    console.log(
      '[TokenService] List retrieved:',
      mapped.count,
      'assets/tokens',
    );
    return mapped;
  }

  /**
   * GET /api/v1/assets/balances/{address} — bulk portfolio (1 request).
   * Fallback: GET /api/v1/token/balances/{address}.
   * Do not replace with list + N per-asset balance calls.
   */
  async getUserTokenBalances(address: string): Promise<TokenBalanceResponse[]> {
    console.log('[TokenService] Fetching user portfolio balances:', address);
    const balances = await assetsThenLegacy(
      'getUserTokenBalances',
      async () => {
        const data = await quicRequest<{
          address?: string;
          balances?: RawBalance[];
        }>(`/api/v1/assets/balances/${address}`);
        return (data.balances || []).map(normalizeBalance);
      },
      async () => {
        const data = await quicRequest<{
          address?: string;
          balances?: RawBalance[];
        }>(`/api/v1/token/balances/${address}`);
        return (data.balances || []).map(normalizeBalance);
      },
    );
    console.log(
      '[TokenService] User portfolio balances retrieved:',
      balances.length,
      'assets',
    );
    return balances;
  }

  /**
   * GET /api/v1/assets/symbol/available/{symbol}
   * Fallback: GET /api/v1/token/symbol/available/{symbol}
   */
  async checkSymbolAvailable(
    symbol: string,
  ): Promise<{ symbol: string; available: boolean }> {
    const symbolUpper = symbol.trim().toUpperCase();
    return assetsThenLegacy(
      'checkSymbolAvailable',
      () =>
        publicQuicRequest<{ symbol: string; available: boolean }>(
          `/api/v1/assets/symbol/available/${symbolUpper}`,
        ),
      () =>
        publicQuicRequest<{ symbol: string; available: boolean }>(
          `/api/v1/token/symbol/available/${symbolUpper}`,
        ),
    );
  }

  /** POST /api/v1/token/burn — Dilithium-signed */
  async burnToken(request: TokenBurnRequest): Promise<TokenBurnResponse> {
    console.log('[TokenService] Burning tokens for:', request.token_id);
    const signingResult =
      await nativeIdentityProvisioning.signTokenBurnTransaction({
        tokenId: request.token_id,
        amount: coerceAmountAtoms(request.amount),
      });
    console.log(
      '[TokenService] Burn transaction signed, hex length:',
      signingResult.signed_tx.length,
    );

    const data = await quicRequest<TokenBurnResponse>('/api/v1/token/burn', {
      method: 'POST',
      body: JSON.stringify({ signed_tx: signingResult.signed_tx }),
    });
    console.log('[TokenService] Tokens burned:', data.amount_burned);
    return data;
  }
}

const tokenServiceInstance = new TokenService();
export default tokenServiceInstance;
export { TokenService, resolveAssetId };
