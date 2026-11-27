import {useMemo, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {localizedField} from '@/lib/i18n';
import {filterSubCategories, subCategoryCount} from '@/lib/categories';
import {
  BreadcrumbNav as Breadcrumbs,
  type BreadcrumbItem,
} from '@/components/layout/MarketplaceBreadcrumbs';
import type {Category, SubCategory} from '@/types';
import './category.css';

export {Breadcrumbs, type BreadcrumbItem};

const COLLAPSED_LIMIT = 10;

export interface SubcategoryBarProps {
  category?: Category | null;
  subCategories: SubCategory[];
  activeSubCategoryId?: string | null;
  onSelect: (subCategoryId: string | undefined) => void;
}

/**
 * Evenly distributed subcategory selector grid with an explicit "All in category"
 * option, tabular listing counts when provided, instant search when there are
 * many subcategories, and clean expand/collapse behavior.
 */
export const SubcategoryBar = ({
  category,
  subCategories,
  activeSubCategoryId,
  onSelect,
}: SubcategoryBarProps) => {
  const {t, i18n} = useTranslation();
  const [filterTerm, setFilterTerm] = useState('');
  const [expanded, setExpanded] = useState(false);

  const activeSubs = useMemo(
    () => filterSubCategories(subCategories, filterTerm, i18n.language),
    [subCategories, filterTerm, i18n.language],
  );

  if (!subCategories.length) return null;

  const categoryName = category ? localizedField(category, 'name', i18n.language) : '';
  const showSearch = subCategories.length > 8;
  const trimmed = filterTerm.trim();

  // Keep the currently selected subcategory visible even when collapsed.
  let visible = expanded || trimmed ? activeSubs : activeSubs.slice(0, COLLAPSED_LIMIT);
  if (
    activeSubCategoryId &&
    !visible.some(item => String(item.id) === String(activeSubCategoryId))
  ) {
    const selectedItem = activeSubs.find(
      item => String(item.id) === String(activeSubCategoryId),
    );
    if (selectedItem) {
      visible = [...visible.slice(0, COLLAPSED_LIMIT - 1), selectedItem];
    }
  }
  const hiddenCount = Math.max(0, activeSubs.length - visible.length);

  return (
    <section className="subcat-bar" aria-label={t('search.subCategory')}>
      <div className="subcat-bar__head">
        <h2 className="subcat-bar__title">
          {t('search.subCategory')}
          {subCategories.length ? ` · ${subCategories.length}` : ''}
        </h2>
        {showSearch ? (
          <input
            type="search"
            className="input subcat-bar__filter"
            value={filterTerm}
            placeholder={t('categories.filterSubcategories')}
            aria-label={t('categories.filterSubcategories')}
            onChange={event => setFilterTerm(event.target.value)}
          />
        ) : null}
      </div>

      <div className="subcat-bar__grid">
        {!trimmed ? (
          <button
            type="button"
            className={`subcat-item${!activeSubCategoryId ? ' subcat-item--active' : ''}`}
            aria-pressed={!activeSubCategoryId}
            onClick={() => onSelect(undefined)}>
            <span className="subcat-item__name">
              {categoryName
                ? t('categories.allInCategory', {category: categoryName})
                : t('search.allSubCategories')}
            </span>
          </button>
        ) : null}

        {visible.map(entry => {
          const isSelected = String(activeSubCategoryId ?? '') === String(entry.id);
          const count = subCategoryCount(entry);
          return (
            <button
              key={entry.id}
              type="button"
              className={`subcat-item${isSelected ? ' subcat-item--active' : ''}`}
              aria-pressed={isSelected}
              onClick={() => onSelect(isSelected ? undefined : String(entry.id))}>
              <span className="subcat-item__name">
                {localizedField(entry, 'name', i18n.language)}
              </span>
              {count !== null && count > 0 ? (
                <span className="subcat-item__count">{count}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {!trimmed && (hiddenCount > 0 || (expanded && activeSubs.length > COLLAPSED_LIMIT)) ? (
        <div className="subcat-bar__more">
          <button
            type="button"
            className="cat-card__toggle"
            aria-expanded={expanded}
            onClick={() => setExpanded(prev => !prev)}>
            {expanded
              ? t('categories.showLess')
              : t('categories.showMore', {count: hiddenCount})}
          </button>
        </div>
      ) : null}
    </section>
  );
};
