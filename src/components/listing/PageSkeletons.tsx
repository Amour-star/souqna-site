import {useTranslation} from 'react-i18next';
import {Skeleton} from '@/components/ui';
import {ListingGridSkeleton} from '@/components/listing/ListingCard';
import '@/components/listing/listing.css';
import '@/components/category/category.css';

const TREE_ROW_WIDTHS = ['58%', '76%', '68%', '82%', '64%', '74%', '60%'];
const SUBCAT_TILE_WIDTHS = ['66%', '78%', '58%', '72%', '64%', '80%', '62%', '70%'];

/**
 * Placeholder drawer matching CategoryTabs' expandable subcategories panel.
 */
export const SubcategoryDrawerSkeleton = ({count = 8}: {count?: number}) => (
  <div className="subcat-drawer subcat-drawer--open" aria-hidden="true">
    <div className="subcat-drawer__header">
      <div className="subcat-drawer__toggle">
        <Skeleton width={176} height={16} />
      </div>
    </div>
    <div className="subcat-drawer__body">
      <div className="subcat-drawer__grid">
        {Array.from({length: count}, (_, index) => (
          <div key={index} className="subcat-item subcat-item--skeleton">
            <Skeleton
              width={SUBCAT_TILE_WIDTHS[index % SUBCAT_TILE_WIDTHS.length]}
              height={14}
            />
            <Skeleton width={24} height={12} />
          </div>
        ))}
      </div>
    </div>
  </div>
);

/**
 * Placeholder category tab bar, optionally paired with the subcategory drawer
 * skeleton (used on CategoryPage where an active category is always selected).
 */
export const CategoryTabsSkeleton = ({
  showSubcategories = false,
  tabCount = 7,
}: {
  showSubcategories?: boolean;
  tabCount?: number;
}) => (
  <div className="cat-tabs-shell" aria-hidden="true">
    <div className="cat-tabs-track">
      {Array.from({length: tabCount}, (_, index) => (
        <div key={index} className="cat-tab cat-tab--skeleton">
          <Skeleton width={28} height={28} radius="8px" />
          <Skeleton width={index % 2 === 0 ? 78 : 66} height={14} />
        </div>
      ))}
    </div>
    {showSubcategories ? <SubcategoryDrawerSkeleton /> : null}
  </div>
);

/**
 * Sidebar filter skeleton matching Filters' category tree, price range,
 * currency, condition, location, and action button geometry.
 */
export const FiltersSkeleton = () => (
  <div className="filters stack filters--skeleton" aria-hidden="true">
    <div className="filters-skeleton__group">
      <Skeleton width={88} height={14} />
      <Skeleton width="100%" height={36} />
      <div className="filters-skeleton__tree">
        {TREE_ROW_WIDTHS.map((width, index) => (
          <div key={index} className="cat-tree__skeleton-row">
            <Skeleton width={width} height={14} />
          </div>
        ))}
      </div>
    </div>

    <div className="filters-skeleton__group">
      <Skeleton width={64} height={14} />
      <div className="filters__row">
        <Skeleton width="100%" height={44} />
        <Skeleton width="100%" height={44} />
      </div>
      <Skeleton width="100%" height={44} />
    </div>

    <div className="filters-skeleton__group">
      <Skeleton width={76} height={14} />
      <Skeleton width="100%" height={44} />
    </div>

    <div className="filters-skeleton__group">
      <Skeleton width={72} height={14} />
      <Skeleton width="100%" height={44} />
      <Skeleton width="100%" height={44} />
    </div>

    <Skeleton width="100%" height={44} />
  </div>
);

/**
 * Toolbar skeleton matching results count + sort dropdown alignment.
 */
export const ResultsToolbarSkeleton = () => (
  <div className="search-toolbar" aria-hidden="true">
    <Skeleton width={132} height={18} />
    <div className="search-toolbar__controls">
      <Skeleton width={168} height={44} />
    </div>
  </div>
);

/**
 * Full-page skeleton screen for SearchPage (/search).
 * Used as the Suspense fallback while the route bundle loads so users never
 * see a generic centered spinner before the search layout appears.
 */
export const SearchPageSkeleton = ({cardCount = 12}: {cardCount?: number}) => {
  const {t} = useTranslation();

  return (
    <div
      className="container page page-skeleton"
      role="status"
      aria-busy="true"
      aria-label={t('common.loading')}>
      <span className="sr-only">{t('common.loading')}</span>

      <div className="search-box" aria-hidden="true">
        <div className="search-box__form">
          <div className="page-skeleton__search-input">
            <Skeleton width="100%" height={46} />
          </div>
          <div className="page-skeleton__search-submit">
            <Skeleton width={104} height={46} />
          </div>
        </div>
      </div>

      <CategoryTabsSkeleton />

      <div className="search-layout">
        <div>
          <div className="filters-toggle" aria-hidden="true">
            <Skeleton width="100%" height={44} />
          </div>
          <div className="filters-panel">
            <FiltersSkeleton />
          </div>
        </div>

        <div>
          <ResultsToolbarSkeleton />
          <ListingGridSkeleton count={cardCount} />
        </div>
      </div>
    </div>
  );
};

/**
 * Full-page skeleton screen for CategoryPage (/category/:categoryId/:subCategoryId?).
 * Mirrors the heading, category tabs + subcategory drawer, sidebar filters,
 * toolbar, and listing grid to prevent layout shift while loading.
 */
export const CategoryPageSkeleton = ({cardCount = 12}: {cardCount?: number}) => {
  const {t} = useTranslation();

  return (
    <div
      className="container page page-skeleton"
      role="status"
      aria-busy="true"
      aria-label={t('common.loading')}>
      <span className="sr-only">{t('common.loading')}</span>

      <div className="page-skeleton__heading" aria-hidden="true">
        <Skeleton width={220} height={32} />
      </div>

      <CategoryTabsSkeleton showSubcategories />

      <div className="search-layout">
        <div>
          <div className="filters-toggle" aria-hidden="true">
            <Skeleton width="100%" height={44} />
          </div>
          <div className="filters-panel">
            <FiltersSkeleton />
          </div>
        </div>

        <div>
          <ResultsToolbarSkeleton />
          <ListingGridSkeleton count={cardCount} />
        </div>
      </div>
    </div>
  );
};
