import { useMemo } from 'react';
import { useAuth } from './useAuth';
import { useAsyncData } from './useAsyncData';
import { useTokenRegistry } from './useTokenRegistry';
import tokenService, { resolveAssetId } from '../services/TokenService';
import { TokenBalanceResponse, TokenListItem } from '../types/token';
import { atomsToDisplayLocale } from '../utils/tokenUnits';

export interface TokenDisplay {
  token_id: string;
  /** Same hex as token_id when dual-written (SA-8). */
  asset_id?: string;
  symbol: string;
  name: string;
  /** Null when the node didn't provide decimals — token is in error state. */
  decimals: number | null;
  /** Human-readable balance string, or null if decimals are unknown. */
  balance: string | null;
  /** Raw atomic balance as a decimal string (u128-safe). */
  atomicBalance: string;
  isCreatedByUser?: boolean;
  /** Set when the token cannot be safely displayed (e.g. missing decimals). */
  error?: string;
}

export interface UserTokenBalancesData {
  tokens: TokenDisplay[];
  totalTokenCount: number;
  loading: boolean;
  error: Error | null;
}

const normalizeIdentityId = (identityId?: string | null): string | null => {
  if (!identityId) return null;
  const trimmed = identityId.trim();
  if (trimmed.startsWith('did:zhtp:')) {
    return trimmed.substring('did:zhtp:'.length);
  }
  return trimmed;
};

/**
 * Merge the chain-wide asset registry with per-address balances.
 *
 * Every asset known to the chain produces a display entry; balance is 0 when
 * the address holds none. Caller decides whether to filter (e.g. exclude SOV
 * from the custom-tokens tab).
 *
 * Keys use {@link resolveAssetId} so dual-write payloads never lose a row.
 */
const mergeRegistryWithBalances = (
  registry: TokenListItem[],
  balances: TokenBalanceResponse[] | null,
): TokenDisplay[] => {
  const balanceMap = new Map<string, TokenBalanceResponse>();
  (balances ?? []).forEach(b => {
    const id = resolveAssetId(b);
    if (id) balanceMap.set(id, b);
  });

  const buildDisplay = (
    token_id: string,
    symbol: string,
    name: string,
    decimalsRaw: number | undefined | null,
    atomicBalance: string,
  ): TokenDisplay => {
    if (decimalsRaw == null || !Number.isFinite(decimalsRaw) || decimalsRaw < 0) {
      console.warn(
        `[useUserTokenBalances] Token ${symbol} (${token_id}) has no decimals — showing in error state`,
      );
      return {
        token_id,
        asset_id: token_id,
        symbol,
        name,
        decimals: null,
        balance: null,
        atomicBalance,
        error: 'Missing decimals metadata',
      };
    }
    return {
      token_id,
      asset_id: token_id,
      symbol,
      name,
      decimals: decimalsRaw,
      balance: atomsToDisplayLocale(atomicBalance, decimalsRaw),
      atomicBalance,
    };
  };

  const merged: TokenDisplay[] = registry.map(item => {
    const id = resolveAssetId(item);
    const match = balanceMap.get(id);
    const atomicBalance = match?.balance ?? '0';
    const decimalsRaw = item.decimals ?? match?.decimals;
    return buildDisplay(id, item.symbol, item.name, decimalsRaw, atomicBalance);
  });

  // Any balance entry not already in the registry (stale cache, new launch)
  // still gets rendered.
  (balances ?? []).forEach(b => {
    const id = resolveAssetId(b);
    if (!id) return;
    if (!registry.some(t => resolveAssetId(t) === id)) {
      merged.push(
        buildDisplay(id, b.symbol, b.name, b.decimals, b.balance ?? '0'),
      );
    }
  });

  return merged;
};

/**
 * Registry-merged portfolio balances for an address.
 *
 * Loads bulk balances via GET /api/v1/assets/balances/{address} (TokenService
 * falls back to legacy token path on older nodes).
 *
 * @param address Optional wallet ID or identity ID. Defaults to the current
 *   identity ID when omitted (legacy behavior). Pass `selectedWallet.id`
 *   when you want per-wallet balances.
 */
export const useUserTokenBalances = (address?: string | null) => {
  const { currentIdentity } = useAuth();
  const fallbackId = normalizeIdentityId(currentIdentity?.did);
  // Only fall back to the identity DID when the caller passed nothing
  // (`undefined` — they want the legacy "balances for this identity"
  // behavior). Explicit `null` means "I'm still loading the wallet, do
  // not fetch yet" — distinguishing the two prevents an extra fetch
  // against the identity DID that gets immediately overwritten when
  // the real wallet ID resolves a moment later (SIDScreen pattern).
  const queryAddress = address === undefined ? fallbackId : address;

  const { tokens: registry, loading: registryLoading } = useTokenRegistry();

  const { data: balances, loading: balancesLoading, error, retry } = useAsyncData(
    async () => {
      if (!queryAddress) return [];
      console.log(
        '[useUserTokenBalances] 📡 Fetching portfolio balances for:',
        queryAddress,
      );
      // Surface real failures (do not swallow into []) so portfolio screens
      // can show an error instead of a silent empty wallet.
      const result = await tokenService.getUserTokenBalances(queryAddress);
      console.log(
        '[useUserTokenBalances] ✅ Received balances:',
        result.length,
        'assets',
      );
      return result;
    },
    [queryAddress],
    null,
    !queryAddress,
  );

  const tokenData = useMemo<UserTokenBalancesData>(() => {
    const tokens = mergeRegistryWithBalances(registry, balances);
    return {
      tokens,
      totalTokenCount: tokens.length,
      loading: registryLoading || balancesLoading,
      error,
    };
  }, [registry, balances, registryLoading, balancesLoading, error]);

  return {
    ...tokenData,
    refresh: retry,
  };
};
