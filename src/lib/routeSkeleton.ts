export type RouteSkeletonKind = 'search' | 'category' | 'default';

/**
 * Maps a route pathname to the layout-matched Suspense fallback skeleton.
 * Keeps route-level lazy loading aligned with SearchPage and CategoryPage
 * geometry instead of flashing a generic spinner.
 */
export const routeSkeletonKind = (pathname: string): RouteSkeletonKind => {
  const normalized = pathname.trim().replace(/\/+$/, '') || '/';
  if (normalized === '/search' || normalized.startsWith('/search/')) {
    return 'search';
  }
  if (normalized === '/category' || normalized.startsWith('/category/')) {
    return 'category';
  }
  return 'default';
};
