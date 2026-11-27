import {useMemo} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useQuery} from '@tanstack/react-query';
import {useAllSubCategories, useCategories} from '@/hooks/useCategories';
import {fetchProduct} from '@/lib/api/products';
import {
  buildMarketplaceBreadcrumbs,
  matchListingIdFromPath,
  type BreadcrumbItem,
} from '@/lib/breadcrumbs';
import '@/components/category/category.css';

export type {BreadcrumbItem};

const ChevronSeparator = () => (
  <span className="breadcrumbs__sep" aria-hidden="true">
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      <path
        d="M6 3.5L10.5 8L6 12.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </span>
);

export interface BreadcrumbNavProps {
  items: BreadcrumbItem[];
  ariaLabel?: string;
  className?: string;
}

/**
 * Accessible, RTL/LTR-aware breadcrumb trail using clean unboxed typography.
 */
export const BreadcrumbNav = ({items, ariaLabel, className}: BreadcrumbNavProps) => {
  const {t} = useTranslation();
  if (!items.length) return null;

  return (
    <nav
      className={className ? `breadcrumbs ${className}` : 'breadcrumbs'}
      aria-label={ariaLabel ?? t('categories.breadcrumbLabel')}>
      <ol className="breadcrumbs__list">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.to ?? 'current'}-${item.label}-${index}`} className="breadcrumbs__item">
              {index > 0 ? <ChevronSeparator /> : null}
              {item.to && !isLast ? (
                <Link to={item.to} className="breadcrumbs__link">
                  <bdi>{item.label}</bdi>
                </Link>
              ) : (
                <span
                  className="breadcrumbs__current"
                  title={item.label}
                  aria-current={isLast ? 'page' : undefined}>
                  <bdi>{item.label}</bdi>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

/**
 * Route-aware marketplace breadcrumb bar mounted in the application shell.
 * Automatically updates across category, subcategory, listing, search, and city
 * routes so visitors can always backtrack through the hierarchy in one tap.
 */
export const MarketplaceBreadcrumbs = () => {
  const {t, i18n} = useTranslation();
  const location = useLocation();
  const {categories} = useCategories();
  const {byCategoryId} = useAllSubCategories();

  const listingId = matchListingIdFromPath(location.pathname);

  // Shares the exact ['product', id] React Query cache key with ListingPage so
  // navigating to a listing triggers zero duplicate network requests.
  const productQuery = useQuery({
    queryKey: ['product', listingId ?? ''],
    queryFn: () => fetchProduct(listingId as string),
    enabled: Boolean(listingId),
  });

  const items = useMemo(
    () =>
      buildMarketplaceBreadcrumbs({
        pathname: location.pathname,
        search: location.search,
        categories,
        subCategoriesByCategoryId: byCategoryId,
        product: listingId ? productQuery.data : null,
        language: i18n.language,
        labels: {
          home: t('categories.breadcrumbHome'),
          allCategories: t('categories.breadcrumbAll'),
          listingFallback: t('categories.breadcrumbListing'),
        },
      }),
    [
      location.pathname,
      location.search,
      categories,
      byCategoryId,
      listingId,
      productQuery.data,
      i18n.language,
      t,
    ],
  );

  if (!items.length) return null;

  return (
    <div className="breadcrumb-bar">
      <div className="container">
        <BreadcrumbNav items={items} className="breadcrumbs--bar" />
      </div>
    </div>
  );
};
