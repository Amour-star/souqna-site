import {readRecentSearches} from '@/hooks/useSearchFilters';
import type {Product} from '@/types';

export const VIEWED_LISTINGS_KEY = 'souqna.viewedListings';
export const BROWSED_CATEGORIES_KEY = 'souqna.browsedCategories';
export const LAST_SEARCH_AT_KEY = 'souqna.lastSearchAt';

const MAX_VIEWED = 12;
const MAX_BROWSED_CATEGORIES = 6;

export interface ViewedListingSummary {
  id: string;
  name: string;
  ar_name?: string | null;
  categoryID?: string;
  subCategoryID?: string;
  price?: number | string;
  currency?: string | null;
  location?: string | null;
  image?: string | null;
  viewedAt: number;
}

export interface BrowsedCategoryEntry {
  categoryID: string;
  subCategoryID?: string;
  browsedAt: number;
}

export interface RecommendationSignal {
  kind: 'query' | 'viewed' | 'category';
  q?: string;
  categoryID?: string;
  subCategoryID?: string;
  excludeIds: string[];
  viewedCount: number;
}

const safeReadJson = <T,>(key: string): T | null => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

const safeWriteJson = (key: string, value: unknown) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
};

export const readViewedListings = (): ViewedListingSummary[] => {
  const parsed = safeReadJson<unknown>(VIEWED_LISTINGS_KEY);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(
      (item): item is ViewedListingSummary =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as ViewedListingSummary).id === 'string' &&
        typeof (item as ViewedListingSummary).name === 'string',
    )
    .slice(0, MAX_VIEWED);
};

export const recordViewedListing = (
  product: Pick<
    Product,
    'id' | 'name' | 'ar_name' | 'categoryID' | 'subCategoryID' | 'price' | 'currency' | 'location' | 'images'
  >,
  now = Date.now(),
): ViewedListingSummary[] => {
  const id = String(product.id);
  const entry: ViewedListingSummary = {
    id,
    name: product.name,
    ar_name: product.ar_name ?? null,
    categoryID: product.categoryID ? String(product.categoryID) : undefined,
    subCategoryID: product.subCategoryID ? String(product.subCategoryID) : undefined,
    price: product.price,
    currency: product.currency ?? null,
    location: product.location ?? null,
    image: product.images?.[0]?.path ?? null,
    viewedAt: now,
  };

  const next = [entry, ...readViewedListings().filter(item => item.id !== id)].slice(0, MAX_VIEWED);
  safeWriteJson(VIEWED_LISTINGS_KEY, next);
  return next;
};

export const readBrowsedCategories = (): BrowsedCategoryEntry[] => {
  const parsed = safeReadJson<unknown>(BROWSED_CATEGORIES_KEY);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(
      (item): item is BrowsedCategoryEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as BrowsedCategoryEntry).categoryID === 'string',
    )
    .slice(0, MAX_BROWSED_CATEGORIES);
};

export const recordBrowsedCategory = (
  categoryID?: string | null,
  subCategoryID?: string | null,
  now = Date.now(),
): BrowsedCategoryEntry[] => {
  const cat = categoryID ? String(categoryID).trim() : '';
  if (!cat) return readBrowsedCategories();
  const sub = subCategoryID ? String(subCategoryID).trim() : undefined;

  const entry: BrowsedCategoryEntry = {
    categoryID: cat,
    subCategoryID: sub || undefined,
    browsedAt: now,
  };

  const next = [
    entry,
    ...readBrowsedCategories().filter(
      item => !(item.categoryID === cat && (item.subCategoryID ?? '') === (sub ?? '')),
    ),
  ].slice(0, MAX_BROWSED_CATEGORIES);

  safeWriteJson(BROWSED_CATEGORIES_KEY, next);
  return next;
};

export const markSearchTimestamp = (now = Date.now()): void => {
  try {
    window.localStorage.setItem(LAST_SEARCH_AT_KEY, String(now));
  } catch {
    /* storage unavailable */
  }
};

export const readLastSearchTimestamp = (): number => {
  try {
    const raw = window.localStorage.getItem(LAST_SEARCH_AT_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
};

export const clearBrowsingHistory = (): void => {
  try {
    window.localStorage.removeItem(VIEWED_LISTINGS_KEY);
    window.localStorage.removeItem(BROWSED_CATEGORIES_KEY);
    window.localStorage.removeItem(LAST_SEARCH_AT_KEY);
  } catch {
    /* storage unavailable */
  }
};

/**
 * Picks the strongest, most recent browsing signal (recent search query,
 * recently viewed listing's category/subcategory, or recently browsed category)
 * to power Kleinanzeigen-style "related to what you were looking for" feeds.
 */
export const deriveRecommendationSignal = (
  viewed: ViewedListingSummary[] = readViewedListings(),
  browsed: BrowsedCategoryEntry[] = readBrowsedCategories(),
  recentSearches: string[] = readRecentSearches(),
  lastSearchAt: number = readLastSearchTimestamp(),
): RecommendationSignal | null => {
  const excludeIds = viewed.slice(0, 6).map(item => item.id);

  const latestViewed = viewed.find(item => Boolean(item.categoryID));
  const latestBrowsed = browsed[0];
  const latestQuery = recentSearches[0]?.trim() || '';

  const candidates: {ts: number; signal: RecommendationSignal}[] = [];

  if (latestQuery) {
    candidates.push({
      ts: lastSearchAt || 1,
      signal: {
        kind: 'query',
        q: latestQuery,
        excludeIds,
        viewedCount: viewed.length,
      },
    });
  }

  if (latestViewed?.categoryID) {
    candidates.push({
      ts: latestViewed.viewedAt || 2,
      signal: {
        kind: 'viewed',
        categoryID: latestViewed.categoryID,
        subCategoryID: latestViewed.subCategoryID,
        excludeIds,
        viewedCount: viewed.length,
      },
    });
  }

  if (latestBrowsed?.categoryID) {
    candidates.push({
      ts: latestBrowsed.browsedAt || 1,
      signal: {
        kind: 'category',
        categoryID: latestBrowsed.categoryID,
        subCategoryID: latestBrowsed.subCategoryID,
        excludeIds,
        viewedCount: viewed.length,
      },
    });
  }

  if (!candidates.length) return null;
  candidates.sort((a, b) => b.ts - a.ts);
  return candidates[0].signal;
};
