import {useTranslation} from 'react-i18next';
import {localizedField} from '@/lib/i18n';
import {CONDITION} from '@/lib/config';
import {fieldOptions} from '@/lib/fieldOptions';
import type {Category, ProductFilters, SubCategory} from '@/types';
import './category.css';

interface ActiveFilterTag {
  key: string;
  label: string;
  onRemove: () => void;
}

export interface ActiveFiltersBarProps {
  filters: ProductFilters;
  categories: Category[];
  subCategories: SubCategory[];
  /** Omit category from removable chips when it is fixed by the route (e.g. CategoryPage). */
  lockCategory?: boolean;
  /** Omit location from removable chips when fixed by the route (e.g. CityPage). */
  lockLocation?: boolean;
  onChange: (next: ProductFilters) => void;
  onClearAll: () => void;
  onRemoveSubCategory?: () => void;
}

/**
 * Displays every active search/filter criterion above the listing grid with
 * one-click removal and a single "Clear all" reset action.
 */
export const ActiveFiltersBar = ({
  filters,
  categories,
  subCategories,
  lockCategory = false,
  lockLocation = false,
  onChange,
  onClearAll,
  onRemoveSubCategory,
}: ActiveFiltersBarProps) => {
  const {t, i18n} = useTranslation();

  const tags: ActiveFilterTag[] = [];

  if (filters.q?.trim()) {
    tags.push({
      key: 'q',
      label: t('search.keywordChip', {term: filters.q.trim()}),
      onRemove: () => onChange({...filters, q: undefined, page: 1}),
    });
  }

  const activeCategory = categories.find(c => String(c.id) === String(filters.categoryID ?? ''));
  if (!lockCategory && filters.categoryID && activeCategory) {
    tags.push({
      key: 'category',
      label: localizedField(activeCategory, 'name', i18n.language),
      onRemove: () =>
        onChange({
          ...filters,
          categoryID: undefined,
          subCategoryID: undefined,
          attrs: undefined,
          page: 1,
        }),
    });
  }

  const activeSub = subCategories.find(s => String(s.id) === String(filters.subCategoryID ?? ''));
  if (filters.subCategoryID && activeSub) {
    tags.push({
      key: 'subcategory',
      label: localizedField(activeSub, 'name', i18n.language),
      onRemove: () => {
        if (onRemoveSubCategory) onRemoveSubCategory();
        else onChange({...filters, subCategoryID: undefined, page: 1});
      },
    });
  }

  const hasMin = typeof filters.minPrice === 'number';
  const hasMax = typeof filters.maxPrice === 'number';
  if (hasMin || hasMax) {
    const unit = filters.currency ? ` ${filters.currency}` : '';
    const label =
      hasMin && hasMax
        ? t('search.priceBetween', {
            min: `${filters.minPrice}${unit}`,
            max: `${filters.maxPrice}${unit}`,
          })
        : hasMin
          ? t('search.priceFrom', {price: `${filters.minPrice}${unit}`})
          : t('search.priceTo', {price: `${filters.maxPrice}${unit}`});
    tags.push({
      key: 'price',
      label,
      onRemove: () =>
        onChange({...filters, minPrice: undefined, maxPrice: undefined, page: 1}),
    });
  }

  if (filters.currency && !hasMin && !hasMax) {
    tags.push({
      key: 'currency',
      label: t(`search.currency_${filters.currency}`, {defaultValue: filters.currency}),
      onRemove: () => onChange({...filters, currency: undefined, page: 1}),
    });
  }

  if (typeof filters.condition === 'number') {
    tags.push({
      key: 'condition',
      label:
        filters.condition === CONDITION.NEW ? t('listing.new') : t('listing.used'),
      onRemove: () => onChange({...filters, condition: undefined, page: 1}),
    });
  }

  if (!lockLocation && filters.location) {
    tags.push({
      key: 'location',
      label: filters.location,
      onRemove: () => onChange({...filters, location: undefined, page: 1}),
    });
  }

  if (!lockLocation && typeof filters.lat === 'number' && typeof filters.long === 'number') {
    tags.push({
      key: 'nearMe',
      label: t('search.nearMe', {count: filters.radius ?? 50}),
      onRemove: () =>
        onChange({...filters, lat: undefined, long: undefined, radius: undefined, page: 1}),
    });
  }

  if (filters.attrs) {
    const fields = activeCategory?.fields ?? [];
    Object.entries(filters.attrs).forEach(([fieldName, rawValue]) => {
      if (!rawValue) return;
      const fieldDef = fields.find(f => f.name === fieldName);
      const fieldLabel = fieldDef
        ? localizedField(fieldDef, 'label', i18n.language)
        : fieldName;
      const optionLabel = fieldDef
        ? fieldOptions(fieldDef, i18n.language).find(opt => opt.value === rawValue)?.label ??
          rawValue
        : rawValue;
      tags.push({
        key: `attr-${fieldName}`,
        label: `${fieldLabel}: ${optionLabel}`,
        onRemove: () => {
          const next = {...(filters.attrs ?? {})};
          delete next[fieldName];
          onChange({
            ...filters,
            attrs: Object.keys(next).length ? next : undefined,
            page: 1,
          });
        },
      });
    });
  }

  if (!tags.length) return null;

  return (
    <div className="active-filters" role="region" aria-label={t('search.activeFilters')}>
      {tags.map(tag => (
        <button
          key={tag.key}
          type="button"
          className="active-filters__tag"
          aria-label={t('search.removeFilter', {label: tag.label})}
          onClick={tag.onRemove}>
          <span>{tag.label}</span>
          <span className="active-filters__x" aria-hidden="true">
            ×
          </span>
        </button>
      ))}

      {tags.length > 1 ? (
        <button type="button" className="active-filters__clear" onClick={onClearAll}>
          {t('search.clearFilters')}
        </button>
      ) : null}
    </div>
  );
};
