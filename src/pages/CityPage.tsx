import {useState} from 'react';
import {useNavigate, useParams, useSearchParams} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {MetaTags} from '@/components/seo/MetaTags';
import {useCategories, useSubCategories} from '@/hooks/useCategories';
import {useProductSearch} from '@/hooks/useProductSearch';
import {useSearchFilters} from '@/hooks/useSearchFilters';
import {Filters} from '@/components/listing/Filters';
import {MobileFilterDrawer} from '@/components/listing/MobileFilterDrawer';
import {ListingGrid, ListingGridSkeleton} from '@/components/listing/ListingCard';
import {CategoryTabs} from '@/components/category/CategoryTabs';
import {ActiveFiltersBar} from '@/components/category/ActiveFiltersBar';
import {Button, EmptyState, ErrorState, Select} from '@/components/ui';
import {localizedField} from '@/lib/i18n';
import {countActiveFilters} from '@/lib/categories';
import {cityBySlug} from '@/lib/cities';
import {PAGE_SIZE} from '@/lib/config';
import type {SortOption} from '@/types';
import NotFoundPage from './NotFoundPage';

/**
 * City landing page: `/city/<slug>` and `/city/<slug>/<categoryId>`.
 * The server (api/page.ts) renders the same page for crawlers and decides
 * whether it is indexable; this component is what users see once the app boots.
 */
const CityPage = () => {
  const {t, i18n} = useTranslation();
  const navigate = useNavigate();
  const {slug = '', categoryId} = useParams();
  const [searchParams] = useSearchParams();
  const city = cityBySlug(slug);
  const {categories} = useCategories();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const {filters, setFilters, clearFilters} = useSearchFilters({
    cityId: city?.id,
    ...(categoryId ? {categoryID: categoryId} : {}),
  });
  const activeCategoryId = categoryId ?? filters.categoryID;
  const {subCategories} = useSubCategories(activeCategoryId);

  const query = useProductSearch({
    ...filters,
    cityId: city?.id,
    ...(categoryId ? {categoryID: categoryId} : {}),
  });

  const category = categories.find(entry => String(entry.id) === String(activeCategoryId ?? ''));
  const cityName = city ? (i18n.language === 'ar' ? city.ar : city.en) : '';
  const categoryName = category ? localizedField(category, 'name', i18n.language) : '';
  const heading = categoryName
    ? t('city.headingWithCategory', {category: categoryName, city: cityName})
    : t('city.heading', {city: cityName});

  const total = query.data?.totalRecords ?? 0;
  const page = filters.page ?? 1;
  const totalPages = Math.max(1, Math.ceil(total / (filters.pageSize ?? PAGE_SIZE)));
  const activeCount = countActiveFilters(filters, {
    ignoreCategory: Boolean(categoryId),
    ignoreLocation: true,
  });

  const navigateCityTaxonomy = (
    nextCatId: string | undefined,
    nextSubId: string | undefined,
  ) => {
    if (!city) return;
    const preserved = new URLSearchParams(searchParams);
    preserved.delete('category');
    preserved.delete('page');

    const categoryChanged = String(nextCatId ?? '') !== String(activeCategoryId ?? '');
    if (categoryChanged) {
      Array.from(preserved.keys()).forEach(key => {
        if (key.startsWith('attr.')) preserved.delete(key);
      });
    }

    if (nextSubId) preserved.set('subcategory', nextSubId);
    else preserved.delete('subcategory');

    const qs = preserved.toString();
    const suffix = qs ? `?${qs}` : '';

    if (!nextCatId) {
      navigate(`/city/${city.slug}${suffix}`);
      return;
    }
    navigate(`/city/${city.slug}/${nextCatId}${suffix}`);
  };

  if (!city) return <NotFoundPage />;

  return (
    <div className="container page">
      <MetaTags
        title={heading}
        description={t('city.description', {city: cityName})}
        canonicalPath={`/city/${city.slug}${categoryId ? `/${categoryId}` : ''}`}
        language={i18n.language}
      />
      <h1>{heading}</h1>

      <CategoryTabs
        categories={categories}
        activeCategoryId={activeCategoryId}
        activeSubCategoryId={filters.subCategoryID}
        subCategories={subCategories}
        allTabLabel={t('city.allInCity', {city: cityName})}
        onSelectCategory={nextCatId => navigateCityTaxonomy(nextCatId, undefined)}
        onSelectSubCategory={nextSubId => navigateCityTaxonomy(activeCategoryId, nextSubId)}
      />

      <div className="search-layout">
        <div>
          <Button
            className="filters-toggle"
            variant="secondary"
            block
            aria-expanded={filtersOpen}
            aria-controls="city-filters-panel"
            onClick={() => setFiltersOpen(open => !open)}>
            {filtersOpen
              ? t('search.hideFilters')
              : activeCount > 0
                ? t('search.filterCount', {count: activeCount})
                : t('search.showFilters')}
          </Button>

          <MobileFilterDrawer
            id="city-filters-panel"
            open={filtersOpen}
            activeCount={activeCount}
            resultsCount={query.isLoading ? undefined : total}
            onClose={() => setFiltersOpen(false)}
            onClear={clearFilters}>
            <Filters
              value={filters}
              hideLocation
              onChange={setFilters}
              onClear={clearFilters}
              onSelectCategory={navigateCityTaxonomy}
            />
          </MobileFilterDrawer>
        </div>

        <div>
          <ActiveFiltersBar
            filters={filters}
            categories={categories}
            subCategories={subCategories}
            lockCategory={Boolean(categoryId)}
            lockLocation
            onChange={setFilters}
            onClearAll={clearFilters}
          />

          <div className="search-toolbar">
            <p className="search-toolbar__count" aria-live="polite">
              {query.isLoading
                ? t('search.searching')
                : t('search.resultsCount', {count: total})}
            </p>
            <div className="search-toolbar__controls">
              <label className="sr-only" htmlFor="city-sort">
                {t('search.sortBy')}
              </label>
              <Select
                id="city-sort"
                value={filters.sort ?? 'newest'}
                onChange={event =>
                  setFilters({...filters, sort: event.target.value as SortOption, page: 1})
                }>
                <option value="newest">{t('search.sort.newest')}</option>
                <option value="oldest">{t('search.sort.oldest')}</option>
                <option value="price_asc">{t('search.sort.priceAsc')}</option>
                <option value="price_desc">{t('search.sort.priceDesc')}</option>
              </Select>
            </div>
          </div>

          {query.isError ? (
            <ErrorState onRetry={() => void query.refetch()} />
          ) : query.isLoading ? (
            <ListingGridSkeleton count={12} />
          ) : query.data?.data.length ? (
            <>
              <ListingGrid products={query.data.data} />
              {totalPages > 1 ? (
                <nav className="pagination" aria-label={heading}>
                  <Button
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => setFilters({...filters, page: page - 1})}>
                    {t('common.previous')}
                  </Button>
                  <span className="muted small">{t('common.page', {page})}</span>
                  <Button
                    variant="secondary"
                    disabled={page >= totalPages}
                    onClick={() => setFilters({...filters, page: page + 1})}>
                    {t('common.nextPage')}
                  </Button>
                </nav>
              ) : null}
            </>
          ) : (
            <EmptyState
              icon="📭"
              title={t('search.emptyTitle')}
              body={t('search.emptyBody')}
              action={
                activeCount > 0 ? (
                  <Button variant="secondary" onClick={clearFilters}>
                    {t('search.clearFilters')}
                  </Button>
                ) : undefined
              }
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default CityPage;
