import {useEffect, useState, type FormEvent} from 'react';
import {useSearchParams} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {MetaTags} from '@/components/seo/MetaTags';
import {useCategories, useSubCategories} from '@/hooks/useCategories';
import {
  clearRecentSearches,
  readRecentSearches,
  rememberSearch,
  removeRecentSearch,
  useSearchFilters,
} from '@/hooks/useSearchFilters';
import {useProductSearch} from '@/hooks/useProductSearch';
import {useDebouncedValue} from '@/hooks/useDebouncedValue';
import {Filters} from '@/components/listing/Filters';
import {MobileFilterDrawer} from '@/components/listing/MobileFilterDrawer';
import {ListingGrid, ListingGridSkeleton} from '@/components/listing/ListingCard';
import {CategoryTabs} from '@/components/category/CategoryTabs';
import {ActiveFiltersBar} from '@/components/category/ActiveFiltersBar';
import {Button, EmptyState, ErrorState, Select, Skeleton} from '@/components/ui';
import {countActiveFilters} from '@/lib/categories';
import {PAGE_SIZE} from '@/lib/config';
import type {SortOption} from '@/types';

const SORT_OPTIONS: {value: SortOption; labelKey: string}[] = [
  {value: 'newest', labelKey: 'search.sort.newest'},
  {value: 'oldest', labelKey: 'search.sort.oldest'},
  {value: 'price_asc', labelKey: 'search.sort.priceAsc'},
  {value: 'price_desc', labelKey: 'search.sort.priceDesc'},
];

const SearchPage = () => {
  const {t, i18n} = useTranslation();
  const [searchParams] = useSearchParams();
  const {categories, isLoading: categoriesLoading} = useCategories();
  const {filters, setFilters, clearFilters} = useSearchFilters();
  const {subCategories, isLoading: subCategoriesLoading} = useSubCategories(filters.categoryID);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const term = searchParams.get('q') ?? '';
  const [queryInput, setQueryInput] = useState(term);
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readRecentSearches(),
  );

  // The term is debounced so typing does not fire a request per keystroke;
  // the URL stays the single source of truth.
  const debouncedTerm = useDebouncedValue(filters.q ?? '', 350);
  const query = useProductSearch({...filters, q: debouncedTerm || undefined});

  useEffect(() => {
    setQueryInput(term);
    if (term.trim()) {
      setRecentSearches(rememberSearch(term));
    }
  }, [term]);

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = queryInput.trim();
    if (trimmed) {
      setRecentSearches(rememberSearch(trimmed));
      setFilters({...filters, q: trimmed, page: 1});
    } else {
      setFilters({...filters, q: undefined, page: 1});
    }
  };

  const handleSelectHistory = (savedQuery: string) => {
    setQueryInput(savedQuery);
    setRecentSearches(rememberSearch(savedQuery));
    setFilters({...filters, q: savedQuery, page: 1});
  };

  const handleRemoveHistory = (savedQuery: string) => {
    setRecentSearches(removeRecentSearch(savedQuery));
  };

  const handleClearHistory = () => {
    setRecentSearches(clearRecentSearches());
  };

  const activeCount = countActiveFilters(filters);

  const total = query.data?.totalRecords ?? 0;
  const results = query.data?.data ?? [];
  const page = filters.page ?? 1;
  const totalPages = Math.max(1, Math.ceil(total / (filters.pageSize ?? PAGE_SIZE)));

  return (
    <div className="container page">
      <MetaTags
        title={term ? `${term} — ${t('search.title')}` : t('search.title')}
        description={t('home.heroSubtitle')}
        canonicalPath="/search"
        language={i18n.language}
        noIndex={Boolean(searchParams.toString())}
      />
      <h1 className="sr-only">{t('search.title')}</h1>

      <section className="search-box" aria-label={t('common.searchLabel')}>
        <form className="search-box__form" role="search" onSubmit={handleSearchSubmit}>
          <label className="sr-only" htmlFor="search-page-input">
            {t('common.searchLabel')}
          </label>
          <input
            id="search-page-input"
            className="input search-box__input"
            type="search"
            value={queryInput}
            placeholder={t('home.searchPlaceholder')}
            onChange={event => setQueryInput(event.target.value)}
          />
          <Button type="submit" variant="primary" className="search-box__submit">
            {t('home.searchButton')}
          </Button>
        </form>

        {recentSearches.length > 0 ? (
          <div className="search-history" aria-label={t('search.recentSearches')}>
            <span className="search-history__label">{t('search.recentSearches')}:</span>
            <ul className="search-history__list">
              {recentSearches.map(item => {
                const isActive =
                  term.trim().toLocaleLowerCase() === item.toLocaleLowerCase();
                return (
                  <li
                    key={item}
                    className={`search-history__item${isActive ? ' search-history__item--active' : ''}`}>
                    <button
                      type="button"
                      className="search-history__tag"
                      aria-pressed={isActive}
                      onClick={() => handleSelectHistory(item)}>
                      <span aria-hidden="true">↺</span>
                      <span>{item}</span>
                    </button>
                    <button
                      type="button"
                      className="search-history__remove"
                      aria-label={t('search.removeRecent', {term: item})}
                      onClick={() => handleRemoveHistory(item)}>
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              className="search-history__clear"
              onClick={handleClearHistory}>
              {t('search.clearRecent')}
            </button>
          </div>
        ) : null}
      </section>

      <CategoryTabs
        categories={categories}
        activeCategoryId={filters.categoryID}
        activeSubCategoryId={filters.subCategoryID}
        subCategories={subCategories}
        isLoading={categoriesLoading}
        subCategoriesLoading={subCategoriesLoading}
        allTabLabel={t('search.allCategories')}
        onSelectCategory={nextCatId =>
          setFilters({
            ...filters,
            categoryID: nextCatId,
            subCategoryID: undefined,
            attrs: undefined,
            page: 1,
          })
        }
        onSelectSubCategory={nextSubId =>
          setFilters({...filters, subCategoryID: nextSubId, page: 1})
        }
      />

      <div className="search-layout">
        <div>
          <Button
            className="filters-toggle"
            variant="secondary"
            block
            aria-expanded={filtersOpen}
            aria-controls="filters-panel"
            onClick={() => setFiltersOpen(open => !open)}>
            {filtersOpen
              ? t('search.hideFilters')
              : activeCount > 0
                ? t('search.filterCount', {count: activeCount})
                : t('search.showFilters')}
          </Button>

          <MobileFilterDrawer
            id="filters-panel"
            open={filtersOpen}
            activeCount={activeCount}
            resultsCount={query.isLoading ? undefined : total}
            onClose={() => setFiltersOpen(false)}
            onClear={clearFilters}>
            <Filters value={filters} onChange={setFilters} onClear={clearFilters} />
          </MobileFilterDrawer>
        </div>

        <div>
          <ActiveFiltersBar
            filters={filters}
            categories={categories}
            subCategories={subCategories}
            onChange={setFilters}
            onClearAll={clearFilters}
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
              <label className="sr-only" htmlFor="sort">
                {t('search.sortBy')}
              </label>
              <Select
                id="sort"
                value={filters.sort ?? 'newest'}
                onChange={event =>
                  setFilters({...filters, sort: event.target.value as SortOption, page: 1})
                }>
                {SORT_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {t(option.labelKey)}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {query.isError ? (
            <ErrorState onRetry={() => void query.refetch()} />
          ) : query.isLoading ? (
            <ListingGridSkeleton count={12} />
          ) : results.length ? (
            <>
              <ListingGrid
                products={results}
                animate
                animationKey={searchParams.toString() || 'default'}
              />

              {totalPages > 1 ? (
                <nav className="pagination" aria-label={t('search.title')}>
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
              icon="🔍"
              title={t('search.emptyTitle')}
              body={t('search.emptyBody')}
              action={
                <Button variant="secondary" onClick={clearFilters}>
                  {t('search.clearFilters')}
                </Button>
              }
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default SearchPage;
