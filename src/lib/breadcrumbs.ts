import {cityBySlug} from '@/lib/cities';
import {idFromSlug} from '@/lib/format';
import {localizedField} from '@/lib/i18n';
import type {Category, Product, SubCategory} from '@/types';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export interface BreadcrumbLabels {
  home: string;
  allCategories: string;
  listingFallback: string;
}

export interface BreadcrumbRouteInput {
  pathname: string;
  search: string;
  categories: readonly Category[];
  subCategoriesByCategoryId: Record<string, SubCategory[]>;
  product?: Product | null;
  language: string;
  labels: BreadcrumbLabels;
}

const normalizePath = (pathname: string): string => {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
};

const safeDecode = (segment: string): string => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

/** Extracts the listing id when the pathname matches `/listing/:slug`. */
export const matchListingIdFromPath = (pathname: string): string | null => {
  const normalized = normalizePath(pathname);
  const match = normalized.match(/^\/listing\/([^/]+)$/);
  if (!match) return null;
  const id = idFromSlug(safeDecode(match[1]));
  return id || null;
};

const findCategory = (
  categories: readonly Category[],
  categoryId?: string | null,
): Category | undefined => {
  if (!categoryId) return undefined;
  return categories.find(entry => String(entry.id) === String(categoryId));
};

const findSubCategory = (
  subCategoriesByCategoryId: Record<string, SubCategory[]>,
  categoryId?: string | null,
  subCategoryId?: string | null,
): SubCategory | undefined => {
  if (!subCategoryId) return undefined;
  const targetSub = String(subCategoryId);
  if (categoryId) {
    const list = subCategoriesByCategoryId[String(categoryId)];
    const hit = list?.find(entry => String(entry.id) === targetSub);
    if (hit) return hit;
  }
  for (const list of Object.values(subCategoriesByCategoryId)) {
    const hit = list.find(entry => String(entry.id) === targetSub);
    if (hit) return hit;
  }
  return undefined;
};

/**
 * Pure route-to-breadcrumb resolver for the Souqna marketplace hierarchy.
 * Dynamically builds the backtrack trail for category, subcategory, listing,
 * search, and city routes while returning an empty list for Home and account pages.
 */
export const buildMarketplaceBreadcrumbs = ({
  pathname,
  search,
  categories,
  subCategoriesByCategoryId,
  product,
  language,
  labels,
}: BreadcrumbRouteInput): BreadcrumbItem[] => {
  const normalized = normalizePath(pathname);
  if (normalized === '/') return [];

  const params = new URLSearchParams(search);

  // 1. Category & Subcategory routes: /category/:categoryId(/:subCategoryId)
  const categoryMatch = normalized.match(/^\/category\/([^/]+)(?:\/([^/]+))?$/);
  if (categoryMatch) {
    const categoryId = safeDecode(categoryMatch[1]);
    const subCategoryId = categoryMatch[2]
      ? safeDecode(categoryMatch[2])
      : params.get('subcategory') ?? undefined;

    const category = findCategory(categories, categoryId);
    const subCategory = findSubCategory(subCategoriesByCategoryId, categoryId, subCategoryId);
    const categoryName = category ? localizedField(category, 'name', language) : '';
    const subCategoryName = subCategory ? localizedField(subCategory, 'name', language) : '';

    const items: BreadcrumbItem[] = [
      {label: labels.home, to: '/'},
      {label: labels.allCategories, to: '/search'},
    ];

    if (categoryName) {
      items.push({
        label: categoryName,
        to: subCategoryName ? `/category/${categoryId}` : undefined,
      });
    }

    if (subCategoryName) {
      items.push({label: subCategoryName});
    }

    return items;
  }

  // 2. Listing detail route: /listing/:slug
  const listingId = matchListingIdFromPath(normalized);
  if (listingId) {
    const items: BreadcrumbItem[] = [
      {label: labels.home, to: '/'},
      {label: labels.allCategories, to: '/search'},
    ];

    const categoryId = product?.categoryID
      ? String(product.categoryID)
      : product?.category?.id
        ? String(product.category.id)
        : undefined;
    const subCategoryId = product?.subCategoryID
      ? String(product.subCategoryID)
      : product?.sub_category?.id
        ? String(product.sub_category.id)
        : undefined;

    const category = product?.category ?? findCategory(categories, categoryId);
    const subCategory =
      product?.sub_category ?? findSubCategory(subCategoriesByCategoryId, categoryId, subCategoryId);

    const categoryName = category ? localizedField(category, 'name', language) : '';
    const subCategoryName = subCategory ? localizedField(subCategory, 'name', language) : '';
    const listingTitle = product
      ? (localizedField(product, 'name', language) || product.name || '').trim()
      : '';

    if (categoryName && categoryId) {
      items.push({
        label: categoryName,
        to: `/category/${categoryId}`,
      });
    }

    if (subCategoryName && categoryId && subCategoryId) {
      items.push({
        label: subCategoryName,
        to: `/category/${categoryId}/${subCategoryId}`,
      });
    }

    items.push({
      label: listingTitle || labels.listingFallback,
    });

    return items;
  }

  // 3. Search route: /search(?q=&category=&subcategory=)
  if (normalized === '/search') {
    const categoryId = params.get('category') ?? undefined;
    const subCategoryId = params.get('subcategory') ?? undefined;
    const term = (params.get('q') ?? '').trim();

    const category = findCategory(categories, categoryId);
    const subCategory = findSubCategory(subCategoriesByCategoryId, categoryId, subCategoryId);
    const categoryName = category ? localizedField(category, 'name', language) : '';
    const subCategoryName = subCategory ? localizedField(subCategory, 'name', language) : '';

    const hasChildren = Boolean(categoryName || subCategoryName || term);
    const items: BreadcrumbItem[] = [
      {label: labels.home, to: '/'},
      {label: labels.allCategories, to: hasChildren ? '/search' : undefined},
    ];

    if (categoryName && categoryId) {
      items.push({
        label: categoryName,
        to: subCategoryName || term ? `/category/${categoryId}` : undefined,
      });
    }

    if (subCategoryName && categoryId && subCategoryId) {
      items.push({
        label: subCategoryName,
        to: term ? `/category/${categoryId}/${subCategoryId}` : undefined,
      });
    }

    if (term) {
      items.push({label: term});
    }

    return items;
  }

  // 4. City routes: /city/:slug(/:categoryId)(?subcategory=)
  const cityMatch = normalized.match(/^\/city\/([^/]+)(?:\/([^/]+))?$/);
  if (cityMatch) {
    const slug = safeDecode(cityMatch[1]);
    const city = cityBySlug(slug);
    if (!city) return [];

    const categoryId = cityMatch[2]
      ? safeDecode(cityMatch[2])
      : params.get('category') ?? undefined;
    const subCategoryId = params.get('subcategory') ?? undefined;

    const cityName = language === 'ar' ? city.ar : city.en;
    const category = findCategory(categories, categoryId);
    const subCategory = findSubCategory(subCategoriesByCategoryId, categoryId, subCategoryId);
    const categoryName = category ? localizedField(category, 'name', language) : '';
    const subCategoryName = subCategory ? localizedField(subCategory, 'name', language) : '';

    const items: BreadcrumbItem[] = [
      {label: labels.home, to: '/'},
      {
        label: cityName,
        to: categoryName || subCategoryName ? `/city/${city.slug}` : undefined,
      },
    ];

    if (categoryName && categoryId) {
      items.push({
        label: categoryName,
        to: subCategoryName ? `/city/${city.slug}/${categoryId}` : undefined,
      });
    }

    if (subCategoryName) {
      items.push({label: subCategoryName});
    }

    return items;
  }

  return [];
};
