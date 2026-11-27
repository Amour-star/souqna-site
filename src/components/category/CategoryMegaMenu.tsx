import {useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {localizedField} from '@/lib/i18n';
import {mediaUrl} from '@/lib/format';
import {filterTaxonomy} from '@/lib/categories';
import type {Category, SubCategory} from '@/types';
import './category.css';

const SUBS_PER_COLUMN = 6;

export interface CategoryMegaMenuProps {
  open: boolean;
  categories: Category[];
  byCategoryId: Record<string, SubCategory[]>;
  onClose: () => void;
}

/**
 * Multi-column header mega-menu showing all categories and their subcategories
 * side by side with an instant search box so desktop shoppers can reach any
 * subcategory in one click from anywhere in the site.
 */
export const CategoryMegaMenu = ({
  open,
  categories,
  byCategoryId,
  onClose,
}: CategoryMegaMenuProps) => {
  const {t, i18n} = useTranslation();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  const entries = useMemo(
    () => filterTaxonomy(categories, byCategoryId, query, i18n.language),
    [categories, byCategoryId, query, i18n.language],
  );

  if (!open) return null;

  const trimmed = query.trim();

  return (
    <div
      className="mega-menu"
      role="region"
      aria-label={t('categories.megaMenuTitle')}>
      <div className="container mega-menu__inner">
        <div className="mega-menu__top">
          <h2 className="mega-menu__heading">{t('categories.megaMenuTitle')}</h2>
          <input
            ref={inputRef}
            type="search"
            className="input mega-menu__search"
            value={query}
            placeholder={t('categories.searchPlaceholder')}
            aria-label={t('categories.searchLabel')}
            onChange={event => setQuery(event.target.value)}
          />
          <Link to="/search" className="btn btn--secondary btn--sm" onClick={onClose}>
            {t('home.viewAll')}
          </Link>
        </div>

        {entries.length === 0 && trimmed ? (
          <p className="muted">{t('categories.noMatches', {term: trimmed})}</p>
        ) : (
          <div className="mega-menu__grid">
            {entries.map(({category, subCategories}) => {
              const id = String(category.id);
              const image = mediaUrl(category.image);
              const visibleSubs = trimmed
                ? subCategories
                : subCategories.slice(0, SUBS_PER_COLUMN);
              const remaining = Math.max(0, subCategories.length - visibleSubs.length);

              return (
                <div key={id}>
                  <Link
                    to={`/category/${id}`}
                    className="mega-menu__col-head"
                    onClick={onClose}>
                    <span className="mega-menu__col-icon">
                      {image ? (
                        <img src={image} alt="" loading="lazy" width={26} height={26} />
                      ) : (
                        <span aria-hidden="true">🏷️</span>
                      )}
                    </span>
                    <span>{localizedField(category, 'name', i18n.language)}</span>
                  </Link>

                  {visibleSubs.length > 0 ? (
                    <ul className="mega-menu__list">
                      {visibleSubs.map(sub => (
                        <li key={sub.id}>
                          <Link
                            to={`/category/${id}/${sub.id}`}
                            className="mega-menu__link"
                            onClick={onClose}>
                            {localizedField(sub, 'name', i18n.language)}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {remaining > 0 ? (
                    <Link
                      to={`/category/${id}`}
                      className="mega-menu__more"
                      onClick={onClose}>
                      {t('categories.showMore', {count: remaining})}
                    </Link>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
