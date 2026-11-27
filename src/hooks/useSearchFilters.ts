import {useCallback, useMemo} from 'react';
import {useSearchParams} from 'react-router-dom';
import {PAGE_SIZE} from '@/lib/config';
import type {ProductFilters, SortOption} from '@/types';

const SORT_VALUES: SortOption[] = [
  'newest',
  'oldest',
  'price_asc',
  'price_desc',
  'distance',
];

export const RECENT_SEARCHES_KEY = 'souqna.recentSearches';
export const RECENT_SEARCHES_LIMIT = 5;

/** Reads up to the last 5 unique search terms saved in localStorage. */
export const readRecentSearches = (): string[] => {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];

    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      if (!trimmed) continue;
      const key = trimmed.toLocaleLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(trimmed);
      if (result.length >= RECENT_SEARCHES_LIMIT) break;
    }
    return result;
  } catch {
    return [];
  }
};

export const rememberSearch = (term: string): string[] => {
  const trimmed = term.trim();
  const current = readRecentSearches();
  if (!trimmed) return current;

  const key = trimmed.toLocaleLowerCase();
  const next = [
    trimmed,
    ...current.filter(item => item.toLocaleLowerCase() !== key),
  ].slice(0, RECENT_SEARCHES_LIMIT);

  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable */
  }
  return next;
};

export const removeRecentSearch = (term: string): string[] => {
  const key = term.trim().toLocaleLowerCase();
  const next = readRecentSearches().filter(item => item.toLocaleLowerCase() !== key);
  try {
    if (next.length) {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } else {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    }
  } catch {
    /* storage unavailable */
  }
  return next;
};

export const clearRecentSearches = (): string[] => {
  try {
    window.localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    /* storage unavailable */
  }
  return [];
};

const ATTR_PREFIX = 'attr.';

const readAttrs = (params: URLSearchParams): Record<string, string> | undefined => {
  const attrs: Record<string, string> = {};
  params.forEach((value, key) => {
    if (key.startsWith(ATTR_PREFIX) && value) attrs[key.slice(ATTR_PREFIX.length)] = value;
  });
  return Object.keys(attrs).length ? attrs : undefined;
};

const numberParam = (value: string | null): number | undefined => {
  if (value === null || value.trim() === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

/**
 * Filter state lives in the URL, so a filtered search is shareable, survives a
 * reload, and restores itself when the user navigates back from a listing.
 */
export const useSearchFilters = (overrides: Partial<ProductFilters> = {}) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo<ProductFilters>(() => {
    const sortParam = searchParams.get('sort') as SortOption | null;
    return {
      q: searchParams.get('q') ?? undefined,
      categoryID: searchParams.get('category') ?? undefined,
      subCategoryID: searchParams.get('subcategory') ?? undefined,
      location: searchParams.get('location') ?? undefined,
      lat: numberParam(searchParams.get('lat')),
      long: numberParam(searchParams.get('long')),
      radius: numberParam(searchParams.get('radius')),
      minPrice: numberParam(searchParams.get('min')),
      maxPrice: numberParam(searchParams.get('max')),
      condition: numberParam(searchParams.get('condition')),
      currency: searchParams.get('currency') ?? undefined,
      attrs: readAttrs(searchParams),
      sort: sortParam && SORT_VALUES.includes(sortParam) ? sortParam : 'newest',
      page: numberParam(searchParams.get('page')) ?? 1,
      pageSize: PAGE_SIZE,
      ...overrides,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, JSON.stringify(overrides)]);

  const setFilters = useCallback(
    (next: ProductFilters) => {
      const params = new URLSearchParams();
      if (next.q) params.set('q', next.q);
      if (next.categoryID) params.set('category', next.categoryID);
      if (next.subCategoryID) params.set('subcategory', next.subCategoryID);
      if (next.location) params.set('location', next.location);
      if (typeof next.lat === 'number') params.set('lat', String(next.lat));
      if (typeof next.long === 'number') params.set('long', String(next.long));
      if (typeof next.radius === 'number') params.set('radius', String(next.radius));
      if (typeof next.minPrice === 'number') params.set('min', String(next.minPrice));
      if (typeof next.maxPrice === 'number') params.set('max', String(next.maxPrice));
      if (next.condition) params.set('condition', String(next.condition));
      if (next.currency) params.set('currency', next.currency);
      Object.entries(next.attrs ?? {}).forEach(([name, value]) => {
        if (value) params.set(`${ATTR_PREFIX}${name}`, value);
      });
      if (next.sort && next.sort !== 'newest') params.set('sort', next.sort);
      if (next.page && next.page > 1) params.set('page', String(next.page));
      setSearchParams(params, {replace: true});
    },
    [setSearchParams],
  );

  const clearFilters = useCallback(() => {
    const params = new URLSearchParams();
    const term = searchParams.get('q');
    if (term) params.set('q', term);
    setSearchParams(params, {replace: true});
  }, [searchParams, setSearchParams]);

  return {filters, setFilters, clearFilters};
};
