export type RouteSkeletonKind =
  | 'search'
  | 'category'
  | 'profile'
  | 'my-listings'
  | 'seller-profile'
  | 'default';

/**
 * Maps a route pathname to the layout-matched Suspense / auth-hydration
 * fallback skeleton so users never see a generic spinner before the page
 * geometry appears.
 */
export const routeSkeletonKind = (pathname: string): RouteSkeletonKind => {
  const normalized = pathname.trim().replace(/\/+$/, '') || '/';
  if (normalized === '/search' || normalized.startsWith('/search/')) {
    return 'search';
  }
  if (normalized === '/category' || normalized.startsWith('/category/')) {
    return 'category';
  }
  if (normalized === '/profile/listings') {
    return 'my-listings';
  }
  if (normalized === '/profile') {
    return 'profile';
  }
  if (normalized.startsWith('/seller/')) {
    return 'seller-profile';
  }
  return 'default';
};
