/**
 * Tracked tokens storage utilities
 * Shared across screens that read/write the user's tracked token list.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const TRACKED_TOKENS_KEY = 'sov:tracked_tokens';
const LEGACY_CREATED_TOKENS_KEY = 'sov:created_tokens';

/**
 * Load tracked token IDs from storage, migrating from the legacy key if needed.
 */
export const loadTrackedTokenIds = async (): Promise<string[]> => {
  const json = await AsyncStorage.getItem(TRACKED_TOKENS_KEY);
  if (json) {
    return JSON.parse(json);
  }
  const legacy = await AsyncStorage.getItem(LEGACY_CREATED_TOKENS_KEY);
  if (legacy) {
    const ids: string[] = JSON.parse(legacy);
    await AsyncStorage.setItem(TRACKED_TOKENS_KEY, JSON.stringify(ids));
    await AsyncStorage.removeItem(LEGACY_CREATED_TOKENS_KEY);
    return ids;
  }
  return [];
};

/**
 * Persist a new asset ID to the tracked tokens list.
 * Handles legacy migration automatically.
 */
export const saveTrackedTokenId = async (assetId: string): Promise<void> => {
  const ids = await loadTrackedTokenIds();
  if (!assetId || ids.includes(assetId)) {
    return;
  }
  ids.push(assetId);
  await AsyncStorage.setItem(TRACKED_TOKENS_KEY, JSON.stringify(ids));
  await AsyncStorage.removeItem(LEGACY_CREATED_TOKENS_KEY);
};