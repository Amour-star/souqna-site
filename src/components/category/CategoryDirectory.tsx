import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useSubCategories} from '@/hooks/useCategories';
import {CategoryTabs} from './CategoryTabs';
import {Button} from '@/components/ui';
import {localizedField} from '@/lib/i18n';
import {filterTaxonomy, subCategoryCount} from '@/lib/categories';
import type {Category, SubCategory} from '@/types';
import './category.css';

export interface CategoryDirectoryProps {
  categories: Category[];
  byCategoryId: Record<string, SubCategory[]>;
  isLoading?: boolean;
}

/**
 * Homepage category explorer: renders all categories in one sleek horizontal
 * tab row with an extendable subcategories panel directly underneath, plus an
 * optional instant search bar to jump straight to any category or subcategory.
 */
export const CategoryDirectory = ({
  categories,
  byCategoryId,
  isLoading = false,
}: CategoryDirectoryProps) => {
  const {t, i18n} = useTranslation();
  const activeCategories = useMemo(
    () => categories.filter(cat => cat.status !== 0),
    [categories],
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined);
  const [query, setQuery] = useState('');

  // Select the first category automatically once categories load so its
  // extendable subcategories panel is immediately discoverable.
  useEffect(() => {
    if (!selectedCategoryId && activeCategories.length > 0) {
      setSelectedCategoryId(String(activeCategories[0].id));
    }
  }, [activeCategories, selectedCategoryId]);

  const preloadedSubs = selectedCategoryId ? byCategoryId[selectedCategoryId] ?? [] : [];
  const {subCategories: fetchedSubs} = useSubCategories(
    preloadedSubs.length === 0 ? selectedCategoryId : null,
  );
  const activeSubs = preloadedSubs.length > 0 ? preloadedSubs : fetchedSubs;

  const trimmed = query.trim();
  const searchResults = useMemo(
    () => (trimmed ? filterTaxonomy(activeCategories, byCategoryId, trimmed, i18n.language) : []),
    [activeCategories, byCategoryId, trimmed, i18n.language],
  );

  return (
    <div className="cat-directory">
      {activeCategories.length > 4 ? (
        <div className="cat-directory__toolbar">
          <div className="cat-directory__search-wrap">
            <label className="sr-only" htmlFor="directory-category-search">
              {t('categories.searchLabel')}
            </label>
            <input
              id="directory-category-search"
              type="search"
              className="input cat-directory__search"
              value={query}
              placeholder={t('categories.searchPlaceholder')}
              onChange={event => setQuery(event.target.value)}
            />
            {query ? (
              <button
                type="button"
                className="cat-directory__search-clear"
                aria-label={t('categories.clearSearch')}
                onClick={() => setQuery('')}>
                ✕
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {trimmed ? (
        searchResults.length === 0 ? (
          <div className="cat-directory__empty">
            <p>{t('categories.noMatches', {term: trimmed})}</p>
            <Button variant="secondary" size="sm" onClick={() => setQuery('')}>
              {t('categories.clearSearch')}
            </Button>
          </div>
        ) : (
          <div className="cat-search-results">
            {searchResults.map(({category, subCategories}) => {
              const id = String(category.id);
              return (
                <div key={id} className="cat-search-group">
                  <Link to={`/category/${id}`} className="cat-search-group__head">
                    <span>{localizedField(category, 'name', i18n.language)}</span>
                    <span className="cat-search-group__all">{t('categories.browseAll')}</span>
                  </Link>
                  {subCategories.length > 0 ? (
                    <div className="subcat-drawer__grid">
                      {subCategories.map(sub => {
                        const count = subCategoryCount(sub);
                        return (
                          <Link
                            key={sub.id}
                            to={`/category/${id}/${sub.id}`}
                            className="subcat-item">
                            <span className="subcat-item__name">
                              {localizedField(sub, 'name', i18n.language)}
                            </span>
                            {count !== null && count > 0 ? (
                              <span className="subcat-item__count">{count}</span>
                            ) : null}
                          </Link>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )
      ) : (
        <CategoryTabs
          categories={activeCategories}
          activeCategoryId={selectedCategoryId}
          subCategories={activeSubs}
          isLoading={isLoading}
          mode="link"
          defaultOpen
          onSelectCategory={nextId => setSelectedCategoryId(nextId)}
        />
      )}
    </div>
  );
};
