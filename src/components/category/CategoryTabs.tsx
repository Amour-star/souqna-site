import {useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {Skeleton} from '@/components/ui';
import {SubcategoryDrawerSkeleton} from '@/components/listing/PageSkeletons';
import {localizedField} from '@/lib/i18n';
import {mediaUrl} from '@/lib/format';
import {filterSubCategories, subCategoryCount} from '@/lib/categories';
import type {Category, SubCategory} from '@/types';
import './category.css';

const SUBCAT_PREVIEW_LIMIT = 8;

export interface CategoryTabsProps {
  categories: Category[];
  /** Currently selected category ID (undefined when "All" is active). */
  activeCategoryId?: string | null;
  /** Currently selected subcategory ID, if any. */
  activeSubCategoryId?: string | null;
  /** Subcategories for the active category. */
  subCategories: SubCategory[];
  /** Optional first "All" tab (e.g. "All categories" or "All in Damascus"). */
  allTabLabel?: string;
  /** Loading skeleton state for categories. */
  isLoading?: boolean;
  /** Loading skeleton state for the active category's subcategories drawer. */
  subCategoriesLoading?: boolean;
  /** Error state when subcategories fail to load. */
  subCategoriesError?: boolean;
  /** Retry callback when subcategories fail to load. */
  onRetrySubCategories?: () => void;
  /** Whether selecting a subcategory renders a <Link> (homepage) or triggers a callback (filters). */
  mode?: 'select' | 'link';
  /** Called when a category tab is clicked (or undefined for the "All" tab). */
  onSelectCategory: (categoryId: string | undefined) => void;
  /** Called when a subcategory is clicked in `select` mode. */
  onSelectSubCategory?: (subCategoryId: string | undefined) => void;
  /** Whether clicking the already-selected subcategory toggles it off (default true). */
  allowDeselectSub?: boolean;
  /** Keep subcategories in a wrapping grid even on mobile (useful inside the ad composer). */
  wrapSubcategories?: boolean;
  /** Whether the subcategories panel starts extended when a category is selected. */
  defaultOpen?: boolean;
  /** Optional link to view all listings in the selected category (used in `link` mode). */
  categoryHref?: (categoryId: string) => string;
  /** Optional link to view a subcategory (used in `link` mode). */
  subCategoryHref?: (categoryId: string, subCategoryId: string) => string;
  /** Hide the "All in category" option inside the subcategory drawer (e.g. when posting an ad). */
  hideAllSubOption?: boolean;
  /** Hide existing listing counts inside subcategory pills (e.g. when posting a new ad). */
  hideSubCounts?: boolean;
}

/**
 * Unified single-row category tab bar with an extendable subcategories panel
 * directly underneath. Keeps categories in one clean horizontal row with
 * prev/next scroll controls and smoothly expands/collapses subcategories.
 */
export const CategoryTabs = ({
  categories,
  activeCategoryId,
  activeSubCategoryId,
  subCategories,
  allTabLabel,
  isLoading = false,
  subCategoriesLoading = false,
  subCategoriesError = false,
  onRetrySubCategories,
  mode = 'select',
  onSelectCategory,
  onSelectSubCategory,
  allowDeselectSub = true,
  wrapSubcategories = false,
  defaultOpen = true,
  categoryHref = id => `/category/${id}`,
  subCategoryHref = (catId, subId) => `/category/${catId}/${subId}`,
  hideAllSubOption = false,
  hideSubCounts = false,
}: CategoryTabsProps) => {
  const {t, i18n} = useTranslation();
  const trackRef = useRef<HTMLDivElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(defaultOpen);
  const [showAllSubs, setShowAllSubs] = useState(false);
  const [subQuery, setSubQuery] = useState('');

  const activeCategories = useMemo(
    () => categories.filter(cat => cat.status !== 0),
    [categories],
  );

  const activeCategory = useMemo(
    () => activeCategories.find(cat => String(cat.id) === String(activeCategoryId ?? '')),
    [activeCategories, activeCategoryId],
  );

  // Reset subcategory filter & full-list expansion whenever the category changes.
  useEffect(() => {
    setShowAllSubs(false);
    setSubQuery('');
    if (activeCategoryId) {
      setDrawerOpen(defaultOpen);
    }
  }, [activeCategoryId, defaultOpen]);

  const filteredSubs = useMemo(
    () => filterSubCategories(subCategories, subQuery, i18n.language),
    [subCategories, subQuery, i18n.language],
  );

  const scrollTabs = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const isRtl = document.documentElement.dir === 'rtl';
    const step = Math.max(220, Math.round(el.clientWidth * 0.65));
    const delta =
      direction === 'next' ? (isRtl ? -step : step) : isRtl ? step : -step;
    el.scrollBy({left: delta, behavior: 'smooth'});
  };

  if (isLoading) {
    return (
      <div className="cat-tabs-shell" aria-busy="true">
        <div className="cat-tabs-track" aria-hidden="true">
          {Array.from({length: 7}, (_, idx) => (
            <div key={idx} className="cat-tab cat-tab--skeleton">
              <Skeleton width={28} height={28} radius="8px" />
              <Skeleton width={idx % 2 === 0 ? 78 : 66} height={14} />
            </div>
          ))}
        </div>
        {activeCategoryId && defaultOpen ? <SubcategoryDrawerSkeleton /> : null}
      </div>
    );
  }

  if (!activeCategories.length) return null;

  const activeCatId = activeCategory ? String(activeCategory.id) : undefined;
  const activeCatName = activeCategory
    ? localizedField(activeCategory, 'name', i18n.language)
    : '';
  const activeSubObj = subCategories.find(
    s => String(s.id) === String(activeSubCategoryId ?? ''),
  );
  const activeSubName = activeSubObj
    ? localizedField(activeSubObj, 'name', i18n.language)
    : '';

  const trimmedQuery = subQuery.trim();
  let visibleSubs =
    showAllSubs || trimmedQuery
      ? filteredSubs
      : filteredSubs.slice(0, SUBCAT_PREVIEW_LIMIT);

  if (
    activeSubCategoryId &&
    !visibleSubs.some(item => String(item.id) === String(activeSubCategoryId))
  ) {
    const chosen = filteredSubs.find(
      item => String(item.id) === String(activeSubCategoryId),
    );
    if (chosen) {
      visibleSubs = [...visibleSubs.slice(0, SUBCAT_PREVIEW_LIMIT - 1), chosen];
    }
  }

  const hiddenSubCount = Math.max(0, filteredSubs.length - visibleSubs.length);
  const hasSubs = Boolean(activeCatId && subCategories.length > 0);
  const isRtl = i18n.language === 'ar';

  return (
    <section className="cat-tabs-shell" aria-label={t('nav.categories')}>
      <div className="cat-tabs-bar">
        <button
          type="button"
          className="cat-tabs-scroll"
          aria-label={t('categories.scrollPrev')}
          onClick={() => scrollTabs('prev')}>
          <span aria-hidden="true">{isRtl ? '›' : '‹'}</span>
        </button>

        <div
          ref={trackRef}
          className="cat-tabs-track"
          role="tablist"
          aria-label={t('nav.categories')}>
          {allTabLabel ? (
            <button
              type="button"
              role="tab"
              aria-selected={!activeCatId}
              className={`cat-tab${!activeCatId ? ' cat-tab--active' : ''}`}
              onClick={() => {
                onSelectCategory(undefined);
                setDrawerOpen(false);
              }}>
              <span className="cat-tab__icon cat-tab__icon--all" aria-hidden="true">
                ⊞
              </span>
              <span className="cat-tab__label">{allTabLabel}</span>
            </button>
          ) : null}

          {activeCategories.map(category => {
            const id = String(category.id);
            const isSelected = activeCatId === id;
            const image = mediaUrl(category.image);
            const name = localizedField(category, 'name', i18n.language);

            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-expanded={isSelected && hasSubs ? drawerOpen : undefined}
                className={`cat-tab${isSelected ? ' cat-tab--active' : ''}`}
                onClick={() => {
                  if (isSelected) {
                    // When subcategories are required (e.g. SellPage), keep the drawer open on re-tap.
                    setDrawerOpen(open => (hideAllSubOption ? true : !open));
                  } else {
                    onSelectCategory(id);
                    setDrawerOpen(true);
                  }
                }}>
                <span className="cat-tab__icon">
                  {image ? (
                    <img src={image} alt="" loading="lazy" width={28} height={28} />
                  ) : (
                    <span aria-hidden="true">🏷️</span>
                  )}
                </span>
                <span className="cat-tab__label">{name}</span>
                {isSelected && hasSubs ? (
                  <span
                    className={`cat-tab__chevron${drawerOpen ? ' cat-tab__chevron--open' : ''}`}
                    aria-hidden="true">
                    ▾
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="cat-tabs-scroll"
          aria-label={t('categories.scrollNext')}
          onClick={() => scrollTabs('next')}>
          <span aria-hidden="true">{isRtl ? '‹' : '›'}</span>
        </button>
      </div>

      {hasSubs && activeCatId ? (
        <div
          className={`subcat-drawer${drawerOpen ? ' subcat-drawer--open' : ''}`}>
          <div className="subcat-drawer__header">
            <button
              type="button"
              className="subcat-drawer__toggle"
              aria-expanded={drawerOpen}
              aria-label={
                drawerOpen
                  ? t('categories.collapseSubcategories')
                  : t('categories.expandSubcategories')
              }
              onClick={() => setDrawerOpen(open => !open)}>
              <span className="subcat-drawer__title">
                {activeCatName}
                <span className="subcat-drawer__count">
                  {' '}
                  · {t('categories.subCategoryCount', {count: subCategories.length})}
                </span>
                {!drawerOpen && activeSubName ? (
                  <span className="subcat-drawer__active-pill"> · {activeSubName}</span>
                ) : null}
              </span>
              <span
                className={`subcat-drawer__arrow${drawerOpen ? ' subcat-drawer__arrow--open' : ''}`}
                aria-hidden="true">
                ▾
              </span>
            </button>

            <div className="subcat-drawer__actions">
              {drawerOpen && subCategories.length > 8 ? (
                <input
                  type="search"
                  className="input subcat-drawer__search"
                  value={subQuery}
                  placeholder={t('categories.filterSubcategories')}
                  aria-label={t('categories.filterSubcategories')}
                  onChange={event => setSubQuery(event.target.value)}
                />
              ) : null}

              {mode === 'link' ? (
                <Link to={categoryHref(activeCatId)} className="subcat-drawer__all-link">
                  {t('categories.allInCategory', {category: activeCatName})}
                </Link>
              ) : null}
            </div>
          </div>

          {drawerOpen ? (
            <div className="subcat-drawer__body">
              <div
                className={`subcat-drawer__grid${
                  wrapSubcategories ? ' subcat-drawer__grid--wrap' : ''
                }`}>
                {mode === 'select' && !hideAllSubOption && !trimmedQuery ? (
                  <button
                    type="button"
                    className={`subcat-item${!activeSubCategoryId ? ' subcat-item--active' : ''}`}
                    aria-pressed={!activeSubCategoryId}
                    onClick={() => onSelectSubCategory?.(undefined)}>
                    <span className="subcat-item__name">
                      {t('categories.allInCategory', {category: activeCatName})}
                    </span>
                  </button>
                ) : null}

                {visibleSubs.map(sub => {
                  const subId = String(sub.id);
                  const subName = localizedField(sub, 'name', i18n.language);
                  const count = subCategoryCount(sub);
                  const isSubSelected = String(activeSubCategoryId ?? '') === subId;

                  if (mode === 'link') {
                    return (
                      <Link
                        key={subId}
                        to={subCategoryHref(activeCatId, subId)}
                        className="subcat-item">
                        <span className="subcat-item__name">{subName}</span>
                        {count !== null && count > 0 ? (
                          <span className="subcat-item__count">{count}</span>
                        ) : null}
                      </Link>
                    );
                  }

                  return (
                    <button
                      key={subId}
                      type="button"
                      className={`subcat-item${isSubSelected ? ' subcat-item--active' : ''}`}
                      aria-pressed={isSubSelected}
                      onClick={() =>
                        onSelectSubCategory?.(
                          isSubSelected && allowDeselectSub ? undefined : subId,
                        )
                      }>
                      <span className="subcat-item__name">{subName}</span>
                      {!hideSubCounts && count !== null && count > 0 ? (
                        <span className="subcat-item__count">{count}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {!trimmedQuery &&
              (hiddenSubCount > 0 ||
                (showAllSubs && filteredSubs.length > SUBCAT_PREVIEW_LIMIT)) ? (
                <div className="subcat-drawer__footer">
                  <button
                    type="button"
                    className="subcat-drawer__extend"
                    aria-expanded={showAllSubs}
                    onClick={() => setShowAllSubs(prev => !prev)}>
                    <span>
                      {showAllSubs
                        ? t('categories.showLess')
                        : t('categories.showMore', {count: hiddenSubCount})}
                    </span>
                    <span
                      className={`subcat-drawer__arrow${showAllSubs ? ' subcat-drawer__arrow--open' : ''}`}
                      aria-hidden="true">
                      ▾
                    </span>
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : activeCatId && subCategoriesLoading && drawerOpen ? (
        <SubcategoryDrawerSkeleton />
      ) : activeCatId && subCategoriesError && drawerOpen ? (
        <div className="subcat-drawer subcat-drawer--error" role="alert">
          <div className="subcat-drawer__error">
            <span>{t('sell.subCategoriesLoadError')}</span>
            {onRetrySubCategories ? (
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={onRetrySubCategories}>
                {t('common.retry')}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
};
