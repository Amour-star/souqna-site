import {useMemo} from 'react';
import {useQuery} from '@tanstack/react-query';
import {searchProducts} from '@/lib/api/products';
import {deriveRecommendationSignal, type RecommendationSignal} from '@/lib/browsingHistory';
import type {Product} from '@/types';

const TARGET_COUNT = 8;

const filterExcluded = (items: Product[], excludeSet: Set<string>): Product[] => {
  const seen = new Set<string>();
  const unique: Product[] = [];
  for (const item of items) {
    const id = String(item.id);
    if (excludeSet.has(id) || seen.has(id)) continue;
    seen.add(id);
    unique.push(item);
  }
  return unique;
};

/**
 * Fetches listings related to what the visitor was recently searching for or
 * viewing — Kleinanzeigen's "For you" feed powered by live backend listings.
 */
export const useRecommendedListings = (revision = 0) => {
  const signal: RecommendationSignal | null = useMemo(() => {
    void revision;
    return deriveRecommendationSignal();
  }, [revision]);

  const query = useQuery({
    queryKey: [
      'recommended-listings',
      signal?.kind ?? 'none',
      signal?.q ?? '',
      signal?.categoryID ?? '',
      signal?.subCategoryID ?? '',
      signal?.excludeIds.join(',') ?? '',
    ],
    enabled: Boolean(signal),
    staleTime: 2 * 60_000,
    queryFn: async () => {
      if (!signal) return [];
      const excludeSet = new Set(signal.excludeIds);

      const primary = await searchProducts({
        q: signal.q,
        categoryID: signal.categoryID,
        subCategoryID: signal.subCategoryID,
        page: 1,
        pageSize: TARGET_COUNT + excludeSet.size,
        sort: 'newest',
      });

      const items = filterExcluded(primary.data, excludeSet);

      // If a narrow subcategory returned fewer than 4 related offers, widen to
      // the parent category so the feed always feels rich and useful.
      if (items.length < 4 && signal.categoryID && signal.subCategoryID) {
        const wider = await searchProducts({
          categoryID: signal.categoryID,
          page: 1,
          pageSize: TARGET_COUNT + excludeSet.size,
          sort: 'newest',
        });
        const already = new Set(items.map(item => String(item.id)));
        for (const candidate of filterExcluded(wider.data, excludeSet)) {
          if (!already.has(String(candidate.id))) {
            items.push(candidate);
            already.add(String(candidate.id));
          }
        }
      }

      return items.slice(0, TARGET_COUNT);
    },
  });

  return {
    signal,
    products: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
};
