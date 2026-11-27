import {localizedField} from '@/lib/i18n';
import type {Category, ProductFilters, SubCategory} from '@/types';

/**
 * Normalizes Arabic and Latin strings for tolerant category/subcategory search:
 * folds alef variants, ta marbuta, and alif maqsura, removes Arabic diacritics
 * and tatweel, and lowercases Latin characters.
 */
export const normalizeSearchText = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');

const PROPERTIES_TOKENS = [
  'propert',
  'real estate',
  'realestate',
  'estate',
  'housing',
  'apartments',
  'عقار',
  'شقق',
  'منازل',
  'بيوت',
  'اراضي',
];

const VEHICLES_TOKENS = [
  'vehicle',
  'cars',
  'car',
  'auto',
  'motor',
  'سيار',
  'مركب',
  'اليات',
  'موتور',
  'دراج',
];

/**
 * Priority bucket for marketplace categories:
 * 0 = Properties / Real Estate, 1 = Vehicles / Cars, 2 = everything else.
 */
export const categoryPriorityRank = (
  category: Pick<Category, 'name' | 'ar_name'>,
): number => {
  const combined = `${normalizeSearchText(category.name ?? '')} ${normalizeSearchText(category.ar_name ?? '')}`;
  if (PROPERTIES_TOKENS.some(token => combined.includes(token))) return 0;
  if (VEHICLES_TOKENS.some(token => combined.includes(token))) return 1;
  return 2;
};

/**
 * Sorts marketplace categories so Properties appear first, Vehicles second,
 * and all remaining categories preserve their original backend order.
 */
export const sortCategoriesByPriority = <T extends Pick<Category, 'name' | 'ar_name'>>(
  categories: readonly T[],
): T[] =>
  [...categories].sort((a, b) => categoryPriorityRank(a) - categoryPriorityRank(b));

/** Reads a subcategory's parent category ID defensively across backend field conventions. */
export const subCategoryParentId = (sub: SubCategory): string => {
  const legacy = (sub as SubCategory & {category_id?: string | number}).category_id;
  const raw = sub.categoryID ?? legacy ?? sub.category?.id ?? '';
  return raw ? String(raw) : '';
};

/** Reads a subcategory's listing count when provided by the backend. */
export const subCategoryCount = (sub: SubCategory): number | null => {
  const raw = sub.productsCount ?? sub.products_count;
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
};

/**
 * Groups active subcategories by their parent category ID, keeping higher-volume
 * subcategories first when counts exist while preserving backend order on ties.
 */
export const groupSubCategoriesByCategory = (
  subCategories: SubCategory[],
): Record<string, SubCategory[]> => {
  const grouped: Record<string, SubCategory[]> = {};

  subCategories.forEach(sub => {
    if (sub.status === 0) return;
    const parentId = subCategoryParentId(sub);
    if (!parentId) return;
    if (!grouped[parentId]) grouped[parentId] = [];
    grouped[parentId].push(sub);
  });

  Object.keys(grouped).forEach(parentId => {
    const list = grouped[parentId];
    const hasAnyCount = list.some(item => (subCategoryCount(item) ?? 0) > 0);
    if (hasAnyCount) {
      grouped[parentId] = [...list].sort(
        (a, b) => (subCategoryCount(b) ?? 0) - (subCategoryCount(a) ?? 0),
      );
    }
  });

  return grouped;
};

export interface FilteredTaxonomyEntry {
  category: Category;
  subCategories: SubCategory[];
  matchedDirect: boolean;
}

const matchesQuery = (
  item: {name?: string | null; ar_name?: string | null},
  normalizedQuery: string,
  language: string,
): boolean => {
  if (!normalizedQuery) return true;
  const localized = normalizeSearchText(localizedField(item, 'name', language));
  const en = normalizeSearchText(item.name ?? '');
  const ar = normalizeSearchText(item.ar_name ?? '');
  return (
    localized.includes(normalizedQuery) ||
    en.includes(normalizedQuery) ||
    ar.includes(normalizedQuery)
  );
};

/**
 * Filters categories and their subcategories simultaneously:
 * - When a category name matches, the category and all its subcategories are kept.
 * - When only specific subcategories match, the category is kept with those matching subcategories.
 */
export const filterTaxonomy = (
  categories: Category[],
  byCategoryId: Record<string, SubCategory[]>,
  query: string,
  language: string,
): FilteredTaxonomyEntry[] => {
  const normalized = normalizeSearchText(query);
  const activeCategories = categories.filter(cat => cat.status !== 0);

  if (!normalized) {
    return activeCategories.map(category => ({
      category,
      subCategories: byCategoryId[String(category.id)] ?? [],
      matchedDirect: false,
    }));
  }

  const results: FilteredTaxonomyEntry[] = [];
  activeCategories.forEach(category => {
    const subs = byCategoryId[String(category.id)] ?? [];
    const direct = matchesQuery(category, normalized, language);
    const matchingSubs = subs.filter(sub => matchesQuery(sub, normalized, language));

    if (direct) {
      results.push({
        category,
        subCategories: matchingSubs.length ? matchingSubs : subs,
        matchedDirect: true,
      });
    } else if (matchingSubs.length) {
      results.push({
        category,
        subCategories: matchingSubs,
        matchedDirect: false,
      });
    }
  });

  return results;
};

/** Filters a flat list of subcategories by Arabic or English name. */
export const filterSubCategories = (
  subCategories: SubCategory[],
  query: string,
  language: string,
): SubCategory[] => {
  const normalized = normalizeSearchText(query);
  const active = subCategories.filter(sub => sub.status !== 0);
  if (!normalized) return active;
  return active.filter(sub => matchesQuery(sub, normalized, language));
};

export interface CountFilterOptions {
  ignoreCategory?: boolean;
  ignoreLocation?: boolean;
}

/** Counts active user-applied filters for mobile filter toggle badges and toolbars. */
export const countActiveFilters = (
  filters: ProductFilters,
  options: CountFilterOptions = {},
): number => {
  let count = 0;
  if (!options.ignoreCategory && filters.categoryID) count += 1;
  if (filters.subCategoryID) count += 1;
  if (typeof filters.minPrice === 'number' || typeof filters.maxPrice === 'number') count += 1;
  if (filters.currency) count += 1;
  if (typeof filters.condition === 'number') count += 1;
  if (!options.ignoreLocation && filters.location) count += 1;
  if (!options.ignoreLocation && typeof filters.lat === 'number' && typeof filters.long === 'number') {
    count += 1;
  }
  if (filters.attrs) {
    count += Object.values(filters.attrs).filter(Boolean).length;
  }
  return count;
};
