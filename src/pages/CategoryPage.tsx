import {useEffect, useMemo, useState} from 'react';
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
import {Button, EmptyState, ErrorState, Select, Skeleton} from '@/components/ui';
import {localizedField} from '@/lib/i18n';
import {countActiveFilters} from '@/lib/categories';
import {mediaUrl} from '@/lib/format';
import {PAGE_SIZE} from '@/lib/config';
import {recordBrowsedCategory} from '@/lib/browsingHistory';
import {buildCategoryMeta} from '@/lib/seoMeta';
import type {SortOption} from '@/types';

/**
 * Category landing page. Unlike `/search` these URLs are stable and
 * crawlable, so they carry canonical metadata and breadcrumb structured data.
 */
const CategoryPage = () => {
  const {t, i18n} = useTranslation();
  const navigate = useNavigate();
  const {categoryId, subCategoryId} = useParams();
  const [searchParams] = useSearchParams();
  const {categories, isLoading: categoriesLoading} = useCategories();
  const {subCategories, isLoading: subCategoriesLoading} = useSubCategories(categoryId);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const {filters, setFilters, clearFilters} = useSearchFilters({
    categoryID: categoryId,
    ...(subCategoryId ? {subCategoryID: subCategoryId} : {}),
  });
  const query = useProductSearch(filters);

  const activeSubId = subCategoryId ?? filters.subCategoryID;

  useEffect(() => {
    if (categoryId) {
      recordBrowsedCategory(categoryId, activeSubId);
    }
  }, [categoryId, activeSubId]);

  const category = categories.find(entry => String(entry.id) === String(categoryId ?? ''));
  const subCategory = subCategories.find(entry => String(entry.id) === String(activeSubId ?? ''));
  const categoryName = category ? localizedField(category, 'name', i18n.language) : '';
  const subCategoryName = subCategory
    ? localizedField(subCategory, 'name', i18n.language)
    : '';
  const heading = subCategoryName || categoryName || t('search.title');

  const total = query.data?.totalRecords ?? 0;
  const page = filters.page ?? 1;
  const totalPages = Math.max(1, Math.ceil(total / (filters.pageSize ?? PAGE_SIZE)));
  const activeCount = countActiveFilters(filters, {ignoreCategory: true});

  /** Navigates cleanly between canonical category/subcategory URLs while preserving active filters. */
  const navigateTaxonomy = (nextCatId: string | undefined, nextSubId: string | undefined) => {
    const preserved = new URLSearchParams(searchParams);
    preserved.delete('category');
    preserved.delete('subcategory');
    preserved.delete('page');

    const categoryChanged = String(nextCatId ?? '') !== String(categoryId ?? '');
    if (categoryChanged) {
      Array.from(preserved.keys()).forEach(key => {
        if (key.startsWith('attr.')) preserved.delete(key);
      });
    }

    const qs = preserved.toString();
    const suffix = qs ? `?${qs}` : '';

    if (!nextCatId) {
      navigate(`/search${suffix}`);
      return;
    }
    if (nextSubId) {
      navigate(`/category/${nextCatId}/${nextSubId}${suffix}`);
      return;
    }
    navigate(`/category/${nextCatId}${suffix}`);
  };

  const handleClearAll = () => {
    if (subCategoryId && categoryId) {
      const term = searchParams.get('q');
      navigate(`/category/${categoryId}${term ? `?q=${encodeURIComponent(term)}` : ''}`);
      return;
    }
    clearFilters();
  };

  const categoryMeta = useMemo(
    () =>
      buildCategoryMeta({
        categoryId,
        subCategoryId: activeSubId,
        categoryName,
        subCategoryName,
        totalCount: total > 0 ? total : undefined,
        image: mediaUrl(subCategory?.image) ?? mediaUrl(category?.image),
        language: i18n.language,
      }),
    [
      categoryId,
      activeSubId,
      categoryName,
      subCategoryName,
      total,
      subCategory?.image,
      category?.image,
      i18n.language,
    ],
  );

  const headingLoading =
    (categoriesLoading && !categoryName) ||
    (Boolean(subCategoryId) && subCategoriesLoading && !subCategoryName && !categoryName);

  return (
    <div className="container page">
      <MetaTags {...categoryMeta} />
      {headingLoading ? (
        <div className="page-skeleton__heading" role="status" aria-busy="true">
          <Skeleton width={220} height={32} />
          <span className="sr-only">{t('common.loading')}</span>
        </div>
      ) : (
        <h1>{heading}</h1>
      )}

      <CategoryTabs
        categories={categories}
        activeCategoryId={categoryId}
        activeSubCategoryId={activeSubId}
        subCategories={subCategories}
        isLoading={categoriesLoading}
        subCategoriesLoading={subCategoriesLoading}
        allTabLabel={t('search.allCategories')}
        onSelectCategory={nextCatId => navigateTaxonomy(nextCatId, undefined)}
        onSelectSubCategory={nextSubId => navigateTaxonomy(categoryId, nextSubId)}
      />

      <div className="search-layout">
        <div>
          <Button
            className="filters-toggle"
            variant="secondary"
            block
            aria-expanded={filtersOpen}
            aria-controls="category-filters-panel"
            onClick={() => setFiltersOpen(open => !open)}>
            {filtersOpen
              ? t('search.hideFilters')
              : activeCount > 0
                ? t('search.filterCount', {count: activeCount})
                : t('search.showFilters')}
          </Button>

          <MobileFilterDrawer
            id="category-filters-panel"
            open={filtersOpen}
            activeCount={activeCount}
            resultsCount={query.isLoading ? undefined : total}
            onClose={() => setFiltersOpen(false)}
            onClear={handleClearAll}>
            <Filters
              value={filters}
              onChange={setFilters}
              onClear={handleClearAll}
              onSelectCategory={navigateTaxonomy}
            />
          </MobileFilterDrawer>
        </div>

        <div>
          <ActiveFiltersBar
            filters={filters}
            categories={categories}
            subCategories={subCategories}
            lockCategory
            onChange={setFilters}
            onClearAll={handleClearAll}
            onRemoveSubCategory={() => navigateTaxonomy(categoryId, undefined)}
          />

          <div className="search-toolbar">
            <p className="search-toolbar__count" aria-live="polite" aria-busy={query.isLoading}>
              {query.isLoading ? (
                <span className="search-toolbar__count-skeleton">
                  <Skeleton width={128} height={18} />
                  <span className="sr-only">{t('search.searching')}</span>
                </span>
              ) : (
                t('search.resultsCount', {count: total})
              )}
            </p>
            <div className="search-toolbar__controls">
              <label className="sr-only" htmlFor="category-sort">
                {t('search.sortBy')}
              </label>
              <Select
                id="category-sort"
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
                  <Button variant="secondary" onClick={handleClearAll}>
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

export default CategoryPage;
