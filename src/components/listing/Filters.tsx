import {useEffect, useMemo, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {useCategories, useSubCategories} from '@/hooks/useCategories';
import {localizedField} from '@/lib/i18n';
import {CONDITION} from '@/lib/config';
import {SUPPORTED_CURRENCIES} from '@/lib/format';
import {fieldOptions} from '@/lib/fieldOptions';
import {filterSubCategories, normalizeSearchText, subCategoryCount} from '@/lib/categories';
import {Button, Field, Input, Select, Skeleton} from '@/components/ui';
import {PlaceCombobox} from '@/components/location/PlaceCombobox';
import type {ProductFilters} from '@/types';
import '@/components/category/category.css';

const SUBCAT_COLLAPSE_LIMIT = 8;
const CAT_SKELETON_WIDTHS = ['58%', '76%', '68%', '82%', '64%', '74%', '60%'];
const SUBCAT_SKELETON_WIDTHS = ['64%', '74%', '56%', '70%', '60%'];

export interface FiltersProps {
  value: ProductFilters;
  onChange: (next: ProductFilters) => void;
  onClear: () => void;
  /** Hide location/radius inputs when the page route already fixes the city. */
  hideLocation?: boolean;
  /**
   * Optional custom handler for category/subcategory changes so route-based
   * pages (/category/:id/:subId, /city/:slug/:id) can navigate cleanly.
   */
  onSelectCategory?: (categoryId: string | undefined, subCategoryId: string | undefined) => void;
}

/**
 * Marketplace filter panel.
 *
 * Uses a structured interactive Category & Subcategory tree so users can scan
 * and narrow down categories effortlessly, paired with price, currency,
 * condition, dynamic backend category attributes, and location/radius controls.
 */
export const Filters = ({
  value,
  onChange,
  onClear,
  hideLocation = false,
  onSelectCategory,
}: FiltersProps) => {
  const {t, i18n} = useTranslation();
  const {categories, isLoading: categoriesLoading} = useCategories();
  const {subCategories, isLoading: subCategoriesLoading} = useSubCategories(value.categoryID);

  const activeCategory = categories.find(item => String(item.id) === String(value.categoryID ?? ''));
  const categoryFields = (activeCategory?.fields ?? []).filter(
    field => field.type === 'select' || field.type === 'radio',
  );

  const [catQuery, setCatQuery] = useState('');
  const [subsExpanded, setSubsExpanded] = useState(false);
  const [minPrice, setMinPrice] = useState(value.minPrice?.toString() ?? '');
  const [maxPrice, setMaxPrice] = useState(value.maxPrice?.toString() ?? '');
  const [location, setLocation] = useState(value.location ?? '');
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  useEffect(() => {
    setMinPrice(value.minPrice?.toString() ?? '');
    setMaxPrice(value.maxPrice?.toString() ?? '');
    setLocation(value.location ?? '');
  }, [value.minPrice, value.maxPrice, value.location]);

  useEffect(() => {
    setSubsExpanded(false);
  }, [value.categoryID]);

  const patch = (next: Partial<ProductFilters>) =>
    onChange({...value, ...next, page: 1});

  const chooseCategory = (nextCategoryId: string | undefined, nextSubId: string | undefined) => {
    if (onSelectCategory) {
      onSelectCategory(nextCategoryId, nextSubId);
      return;
    }
    const categoryChanged = String(nextCategoryId ?? '') !== String(value.categoryID ?? '');
    patch({
      categoryID: nextCategoryId,
      subCategoryID: nextSubId,
      ...(categoryChanged ? {attrs: undefined} : {}),
    });
  };

  const filteredCategories = useMemo(() => {
    const active = categories.filter(c => c.status !== 0);
    const norm = normalizeSearchText(catQuery);
    if (!norm) return active;
    return active.filter(cat => {
      const loc = normalizeSearchText(localizedField(cat, 'name', i18n.language));
      const en = normalizeSearchText(cat.name ?? '');
      const ar = normalizeSearchText(cat.ar_name ?? '');
      const isSelected = String(cat.id) === String(value.categoryID ?? '');
      return isSelected || loc.includes(norm) || en.includes(norm) || ar.includes(norm);
    });
  }, [categories, catQuery, i18n.language, value.categoryID]);

  const filteredSubs = useMemo(
    () => filterSubCategories(subCategories, catQuery, i18n.language),
    [subCategories, catQuery, i18n.language],
  );

  const commitPrice = () => {
    const min = minPrice.trim() ? Number(minPrice) : undefined;
    const max = maxPrice.trim() ? Number(maxPrice) : undefined;
    const minValue = Number.isFinite(min as number) ? (min as number) : undefined;
    const maxValue = Number.isFinite(max as number) ? (max as number) : undefined;
    patch({
      minPrice: minValue,
      maxPrice: maxValue,
      // A price bound only means something inside one currency (100,000 SYP is
      // not 100,000 USD), so pick one rather than compare across currencies.
      currency:
        value.currency ?? (minValue !== undefined || maxValue !== undefined ? 'USD' : undefined),
    });
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationError(t('search.locatingError'));
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      position => {
        setLocating(false);
        patch({
          lat: position.coords.latitude,
          long: position.coords.longitude,
          radius: value.radius ?? 50,
        });
      },
      () => {
        setLocating(false);
        setLocationError(t('search.locatingError'));
      },
      {timeout: 10000, maximumAge: 300000},
    );
  };

  const showTreeSearch = categories.length > 7 || subCategories.length > 7;
  const trimmedCatQuery = catQuery.trim();

  return (
    <div className="filters stack">
      <fieldset className="filters__fieldset">
        <legend className="field__label">{t('search.category')}</legend>
        <div
          className="cat-tree"
          aria-busy={categoriesLoading || (Boolean(value.categoryID) && subCategoriesLoading)}>
          {showTreeSearch ? (
            <input
              type="search"
              className="input cat-tree__search"
              value={catQuery}
              placeholder={t('categories.searchPlaceholder')}
              aria-label={t('categories.searchLabel')}
              onChange={event => setCatQuery(event.target.value)}
            />
          ) : null}

          <ul className="cat-tree__list">
            {categoriesLoading && categories.length === 0 ? (
              CAT_SKELETON_WIDTHS.map((width, index) => (
                <li key={index} className="cat-tree__skeleton-row" aria-hidden="true">
                  <Skeleton width={width} height={14} />
                </li>
              ))
            ) : (
              <>
                {!trimmedCatQuery ? (
                  <li>
                    <button
                      type="button"
                      className={`cat-tree__btn${!value.categoryID ? ' cat-tree__btn--active' : ''}`}
                      aria-pressed={!value.categoryID}
                      onClick={() => chooseCategory(undefined, undefined)}>
                      <span>{t('search.allCategories')}</span>
                    </button>
                  </li>
                ) : null}

            {filteredCategories.map(category => {
              const catId = String(category.id);
              const isSelected = String(value.categoryID ?? '') === catId;
              const catName = localizedField(category, 'name', i18n.language);

              let visibleSubs =
                subsExpanded || trimmedCatQuery
                  ? filteredSubs
                  : filteredSubs.slice(0, SUBCAT_COLLAPSE_LIMIT);
              if (
                isSelected &&
                value.subCategoryID &&
                !visibleSubs.some(s => String(s.id) === String(value.subCategoryID))
              ) {
                const chosen = filteredSubs.find(
                  s => String(s.id) === String(value.subCategoryID),
                );
                if (chosen) {
                  visibleSubs = [...visibleSubs.slice(0, SUBCAT_COLLAPSE_LIMIT - 1), chosen];
                }
              }
              const hiddenSubCount = Math.max(0, filteredSubs.length - visibleSubs.length);

              return (
                <li key={catId}>
                  <button
                    type="button"
                    className={`cat-tree__btn${isSelected ? ' cat-tree__btn--active' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => chooseCategory(isSelected ? undefined : catId, undefined)}>
                    <span>{catName}</span>
                  </button>

                  {isSelected && filteredSubs.length > 0 ? (
                    <ul className="cat-tree__sublist" aria-label={t('search.subCategory')}>
                      {!trimmedCatQuery ? (
                        <li>
                          <button
                            type="button"
                            className={`cat-tree__subbtn${!value.subCategoryID ? ' cat-tree__subbtn--active' : ''}`}
                            aria-pressed={!value.subCategoryID}
                            onClick={() => chooseCategory(catId, undefined)}>
                            <span>{t('categories.allInCategory', {category: catName})}</span>
                          </button>
                        </li>
                      ) : null}

                      {visibleSubs.map(sub => {
                        const subId = String(sub.id);
                        const isSubSelected = String(value.subCategoryID ?? '') === subId;
                        const count = subCategoryCount(sub);
                        return (
                          <li key={subId}>
                            <button
                              type="button"
                              className={`cat-tree__subbtn${isSubSelected ? ' cat-tree__subbtn--active' : ''}`}
                              aria-pressed={isSubSelected}
                              onClick={() =>
                                chooseCategory(catId, isSubSelected ? undefined : subId)
                              }>
                              <span>{localizedField(sub, 'name', i18n.language)}</span>
                              {count !== null && count > 0 ? (
                                <span className="cat-tree__count">{count}</span>
                              ) : null}
                            </button>
                          </li>
                        );
                      })}

                      {!trimmedCatQuery && hiddenSubCount > 0 ? (
                        <li>
                          <button
                            type="button"
                            className="cat-tree__more"
                            onClick={() => setSubsExpanded(true)}>
                            {t('categories.showMore', {count: hiddenSubCount})}
                          </button>
                        </li>
                      ) : !trimmedCatQuery &&
                        subsExpanded &&
                        filteredSubs.length > SUBCAT_COLLAPSE_LIMIT ? (
                        <li>
                          <button
                            type="button"
                            className="cat-tree__more"
                            onClick={() => setSubsExpanded(false)}>
                            {t('categories.showLess')}
                          </button>
                        </li>
                      ) : null}
                    </ul>
                  ) : isSelected && subCategoriesLoading ? (
                    <ul
                      className="cat-tree__sublist"
                      aria-label={t('search.subCategory')}
                      aria-busy="true">
                      {SUBCAT_SKELETON_WIDTHS.map((width, index) => (
                        <li key={index} className="cat-tree__skeleton-subrow" aria-hidden="true">
                          <Skeleton width={width} height={13} />
                          <Skeleton width={20} height={11} />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
              </>
            )}
          </ul>
        </div>
      </fieldset>

      <fieldset className="filters__fieldset">
        <legend className="field__label">{t('search.price')}</legend>
        <div className="filters__row">
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            aria-label={t('search.minPrice')}
            placeholder={t('search.minPrice')}
            value={minPrice}
            onChange={event => setMinPrice(event.target.value)}
            onBlur={commitPrice}
          />
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            aria-label={t('search.maxPrice')}
            placeholder={t('search.maxPrice')}
            value={maxPrice}
            onChange={event => setMaxPrice(event.target.value)}
            onBlur={commitPrice}
          />
        </div>
        <Select
          aria-label={t('search.currency')}
          value={value.currency ?? ''}
          onChange={event => patch({currency: event.target.value || undefined})}>
          <option value="">{t('search.anyCurrency')}</option>
          {SUPPORTED_CURRENCIES.map(currency => (
            <option key={currency} value={currency}>
              {t(`search.currency_${currency}`)}
            </option>
          ))}
        </Select>
      </fieldset>

      <Field label={t('search.condition')} htmlFor="filter-condition">
        <Select
          id="filter-condition"
          value={value.condition ?? ''}
          onChange={event =>
            patch({condition: event.target.value ? Number(event.target.value) : undefined})
          }>
          <option value="">{t('search.anyCondition')}</option>
          <option value={CONDITION.NEW}>{t('listing.new')}</option>
          <option value={CONDITION.USED}>{t('listing.used')}</option>
        </Select>
      </Field>

      {categoryFields.map(field => {
        const options = fieldOptions(field, i18n.language);
        if (!options.length) return null;
        const id = `filter-attr-${field.name}`;
        return (
          <Field
            key={field.id}
            label={localizedField(field, 'label', i18n.language)}
            htmlFor={id}>
            <Select
              id={id}
              value={value.attrs?.[field.name] ?? ''}
              onChange={event => {
                const next = {...(value.attrs ?? {})};
                if (event.target.value) next[field.name] = event.target.value;
                else delete next[field.name];
                patch({attrs: Object.keys(next).length ? next : undefined});
              }}>
              <option value="">{t('search.anyValue')}</option>
              {options.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
        );
      })}

      {!hideLocation ? (
        <>
          <Field label={t('search.location')} htmlFor="filter-location" error={locationError}>
            <PlaceCombobox
              id="filter-location"
              value={location}
              placeholder={t('home.locationPlaceholder')}
              includeGovernorates
              onValueChange={setLocation}
              onSelect={place => {
                setLocation(place.name);
                patch({location: place.name});
              }}
              onEnterWithoutSelection={() => patch({location: location.trim() || undefined})}
              onBlurCommit={() => patch({location: location.trim() || undefined})}
            />
          </Field>

          <Button variant="secondary" onClick={useMyLocation} loading={locating}>
            📍 {t('search.useMyLocation')}
          </Button>

          {typeof value.lat === 'number' ? (
            <Field label={t('search.radius')} htmlFor="filter-radius">
              <input
                id="filter-radius"
                type="range"
                min={1}
                max={200}
                step={1}
                value={value.radius ?? 50}
                onChange={event => patch({radius: Number(event.target.value)})}
              />
              <span className="field__hint">
                {t('search.radiusValue', {count: value.radius ?? 50})}
              </span>
            </Field>
          ) : null}
        </>
      ) : null}

      <Button variant="ghost" onClick={onClear}>
        {t('search.clearFilters')}
      </Button>
    </div>
  );
};
