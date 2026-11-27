import type { TokenizeResponse } from '../types';

const LEGACY_VAULT_STORAGE_KEY = 'razorpay_saved_vault_cards';
const VAULT_STORAGE_PREFIX = `${LEGACY_VAULT_STORAGE_KEY}:`;

const getCurrentMerchantId = (): string | null => {
  try {
    const merchant = JSON.parse(localStorage.getItem('merchantInfo') || 'null');
    return typeof merchant?.id === 'string' && merchant.id ? merchant.id : null;
  } catch {
    return null;
  }
};

const getVaultStorageKey = (merchantId = getCurrentMerchantId()): string =>
  `${VAULT_STORAGE_PREFIX}${merchantId || 'anonymous'}`;

/** Assign cards saved by older versions to the account that owned the old shared key. */
export const migrateLegacyVaultCards = (ownerMerchantId: string | null): void => {
  try {
    const legacyCards = localStorage.getItem(LEGACY_VAULT_STORAGE_KEY);
    if (!legacyCards) return;
    if (ownerMerchantId) {
      const scopedKey = getVaultStorageKey(ownerMerchantId);
      if (!localStorage.getItem(scopedKey)) localStorage.setItem(scopedKey, legacyCards);
    }
    // If there is no known owner, discard the shared list rather than exposing it
    // to whichever account happens to sign in next.
    localStorage.removeItem(LEGACY_VAULT_STORAGE_KEY);
  } catch (err) {
    console.error('Failed to migrate saved vault cards', err);
  }
};

const readCards = (): TokenizeResponse[] => {
  const raw = localStorage.getItem(getVaultStorageKey());
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  const seenTokens = new Set<string>();
  return parsed.filter((card): card is TokenizeResponse => {
    if (!card || typeof card.token !== 'string' || !card.token || seenTokens.has(card.token)) return false;
    seenTokens.add(card.token);
    return true;
  });
};

export const getSavedVaultCards = (): TokenizeResponse[] => {
  try {
    return readCards();
  } catch (err) {
    console.error('Failed to load saved vault cards', err);
    return [];
  }
};

export const addSavedVaultCard = (card: TokenizeResponse): TokenizeResponse[] => {
  try {
    const current = getSavedVaultCards();
    // Prevent duplicate cards based on token OR card fingerprint (lastFour + expiryMonth + expiryYear + brand)
    const filtered = current.filter((c) => {
      const isSameToken = c.token && card.token && c.token === card.token;
      const isSameCardNumberAndExpiry =
        c.lastFour === card.lastFour &&
        Number(c.expiryMonth) === Number(card.expiryMonth) &&
        Number(c.expiryYear) === Number(card.expiryYear) &&
        (c.brand || '').toLowerCase() === (card.brand || '').toLowerCase();

      return !isSameToken && !isSameCardNumberAndExpiry;
    });
    const updated = [card, ...filtered];
    localStorage.setItem(getVaultStorageKey(), JSON.stringify(updated));
    return updated;
  } catch (err) {
    console.error('Failed to save vault card', err);
    return getSavedVaultCards();
  }
};

export const removeSavedVaultCard = (token: string): TokenizeResponse[] => {
  try {
    const current = getSavedVaultCards();
    const updated = current.filter((c) => c.token !== token);
    localStorage.setItem(getVaultStorageKey(), JSON.stringify(updated));
    return updated;
  } catch (err) {
    console.error('Failed to remove vault card', err);
    return getSavedVaultCards();
  }
};

export const clearAllSavedVaultCards = (): TokenizeResponse[] => {
  try {
    localStorage.removeItem(getVaultStorageKey());
    return [];
  } catch (err) {
    console.error('Failed to clear vault cards', err);
    return [];
  }
};
