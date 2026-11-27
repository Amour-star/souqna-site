import {CONDITION, PRODUCT_STATUS, SITE_URL, isPublished} from '@/lib/config';
import {listingPath, mediaUrl} from '@/lib/format';
import {HOME_DESCRIPTION} from '@/lib/seoCopy';
import type {Product} from '@/types';

export type JsonLdObject = Record<string, unknown>;

export interface MetaTagsConfig {
  title: string;
  description?: string;
  /** Path relative to the site root (e.g. `/category/10`) or an absolute URL. */
  canonicalPath?: string;
  image?: string | null;
  type?: 'website' | 'article' | 'product';
  /** Set for pages that must never be indexed (account, messages, 404, …). */
  noIndex?: boolean;
  /** BCP-47 language code (`ar` or `en`); defaults to active document language. */
  language?: string;
  /** One or more Schema.org JSON-LD objects injected while mounted. */
  structuredData?: JsonLdObject | JsonLdObject[] | null;
}

export const DEFAULT_OG_IMAGE = `${SITE_URL}/logo.png`;
export const DEFAULT_DESCRIPTION = HOME_DESCRIPTION;

/** Collapses HTML tags, line breaks, and redundant whitespace into a clean single line. */
export const normalizeSeoText = (value: string | null | undefined): string =>
  String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Truncates text on a word boundary so search snippets never cut mid-word. */
export const truncateSeoText = (value: string, maxLength = 158): string => {
  const clean = normalizeSeoText(value);
  if (!clean || clean.length <= maxLength) return clean;
  const budget = Math.max(1, maxLength - 1);
  const sliced = clean.slice(0, budget);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(budget * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[\s,،.;:–—-]+$/, '')}…`;
};

/** Appends the localized Souqna brand suffix unless the title already includes it. */
export const formatSeoTitle = (title: string, language = 'ar'): string => {
  const clean = normalizeSeoText(title);
  const brand = language.startsWith('en') ? 'Souqna' : 'سوقنا';
  if (!clean) return brand;
  if (/سوقنا|Souqna/i.test(clean)) return clean;
  return `${clean} | ${brand}`;
};

/** Maps app language (`ar` | `en`) to standard OpenGraph locale format. */
export const ogLocaleForLanguage = (language = 'ar'): string =>
  language.startsWith('en') ? 'en_US' : 'ar_SY';

/**
 * Builds a clean, normalized canonical URL without query parameters, hashes,
 * duplicate slashes, or trailing slashes (except root `/`).
 */
export const buildCanonicalUrl = (
  canonicalPath?: string,
  siteUrl = SITE_URL,
  fallbackPathname = '/',
): string => {
  const baseOrigin = siteUrl.replace(/\/+$/, '');
  const raw = (canonicalPath ?? fallbackPathname).trim();

  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      const cleanPath = parsed.pathname.replace(/\/{2,}/g, '/').replace(/\/+$/, '') || '/';
      return cleanPath === '/' ? `${parsed.origin}/` : `${parsed.origin}${cleanPath}`;
    } catch {
      return `${baseOrigin}/`;
    }
  }

  const withoutQueryOrHash = raw.split(/[?#]/)[0] ?? '';
  const withLeadingSlash = withoutQueryOrHash.startsWith('/')
    ? withoutQueryOrHash
    : `/${withoutQueryOrHash}`;
  const collapsed = withLeadingSlash.replace(/\/{2,}/g, '/');
  const cleanPath = collapsed === '/' ? '/' : collapsed.replace(/\/+$/, '');

  return cleanPath === '/' ? `${baseOrigin}/` : `${baseOrigin}${cleanPath}`;
};

export interface CategoryMetaInput {
  categoryId?: string;
  subCategoryId?: string;
  categoryName?: string;
  subCategoryName?: string;
  totalCount?: number;
  image?: string | null;
  language?: string;
  siteUrl?: string;
}

/**
 * Builds unique SEO title, description, canonical URL, and CollectionPage +
 * BreadcrumbList structured data for category and subcategory pages.
 */
export const buildCategoryMeta = ({
  categoryId,
  subCategoryId,
  categoryName,
  subCategoryName,
  totalCount,
  image,
  language = 'ar',
  siteUrl = SITE_URL,
}: CategoryMetaInput): MetaTagsConfig => {
  const isEn = language.startsWith('en');
  const cleanCat = normalizeSeoText(categoryName);
  const cleanSub = normalizeSeoText(subCategoryName);
  const canonicalPath = categoryId
    ? subCategoryId
      ? `/category/${categoryId}/${subCategoryId}`
      : `/category/${categoryId}`
    : '/search';

  const canonicalUrl = buildCanonicalUrl(canonicalPath, siteUrl);
  const hasCount = typeof totalCount === 'number' && totalCount > 0;

  let title: string;
  let description: string;

  if (cleanSub && cleanCat) {
    title = isEn
      ? `${cleanSub} — ${cleanCat} in Syria`
      : `${cleanSub} — ${cleanCat} في سوريا`;
    description = isEn
      ? hasCount
        ? `Browse ${totalCount.toLocaleString('en-US')} ${cleanSub} listings under ${cleanCat} in Syria on Souqna. Compare prices and contact sellers directly.`
        : `Browse ${cleanSub} listings under ${cleanCat} in Syria on Souqna. Compare prices, filter by city, and contact sellers directly.`
      : hasCount
        ? `تصفح ${totalCount.toLocaleString('ar-SY')} إعلان في ${cleanSub} ضمن قسم ${cleanCat} في سوريا على سوقنا. قارن الأسعار وتواصل مع البائعين مباشرة.`
        : `تصفح إعلانات ${cleanSub} ضمن قسم ${cleanCat} في سوريا على سوقنا. قارن الأسعار حسب المدينة وتواصل مع البائعين مباشرة.`;
  } else if (cleanCat) {
    title = isEn ? `${cleanCat} for Sale in Syria` : `إعلانات ${cleanCat} في سوريا`;
    description = isEn
      ? hasCount
        ? `Explore ${totalCount.toLocaleString('en-US')} ${cleanCat} ads across Syria on Souqna. Find great deals in Damascus, Aleppo, Homs, and more.`
        : `Browse ${cleanCat} listings in Syria on Souqna. Compare prices, filter by city and condition, and contact sellers directly.`
      : hasCount
        ? `تصفح ${totalCount.toLocaleString('ar-SY')} إعلان في قسم ${cleanCat} في سوريا على سوقنا. قارن الأسعار في دمشق وحلب وحمص وجميع المدن.`
        : `تصفح إعلانات ${cleanCat} في سوريا على سوقنا. قارن الأسعار وتواصل مع البائعين مباشرة في جميع المدن السورية.`;
  } else {
    title = isEn ? 'Browse Categories in Syria' : 'تصفح الأقسام في سوريا';
    description = isEn
      ? 'Explore classified ads by category across Syria on Souqna. Find properties, vehicles, electronics, and local services near you.'
      : DEFAULT_DESCRIPTION;
  }

  const structuredData: JsonLdObject[] = [];
  if (categoryId && cleanCat) {
    const breadcrumbItems: JsonLdObject[] = [
      {
        '@type': 'ListItem',
        position: 1,
        name: isEn ? 'Souqna' : 'سوقنا',
        item: buildCanonicalUrl('/', siteUrl),
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: cleanCat,
        item: buildCanonicalUrl(`/category/${categoryId}`, siteUrl),
      },
    ];

    if (subCategoryId && cleanSub) {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: 3,
        name: cleanSub,
        item: canonicalUrl,
      });
    }

    structuredData.push({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: cleanSub ? `${cleanSub} — ${cleanCat}` : cleanCat,
      description: truncateSeoText(description, 160),
      url: canonicalUrl,
      ...(hasCount ? {numberOfItems: totalCount} : {}),
    });

    structuredData.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems,
    });
  }

  return {
    title,
    description: truncateSeoText(description, 160),
    canonicalPath,
    image: image || DEFAULT_OG_IMAGE,
    type: 'website',
    language,
    structuredData: structuredData.length ? structuredData : null,
  };
};

export interface ListingMetaInput {
  product?: Product | null;
  title?: string;
  description?: string;
  location?: string;
  formattedPrice?: string | null;
  categoryName?: string;
  subCategoryName?: string;
  coverImage?: string | null;
  language?: string;
  isLoading?: boolean;
  isNotFound?: boolean;
  siteUrl?: string;
}

/**
 * Builds unique SEO title, description, canonical URL, social image, and
 * Product + BreadcrumbList structured data for an individual listing page.
 */
export const buildListingMeta = ({
  product,
  title,
  description,
  location,
  formattedPrice,
  categoryName,
  subCategoryName,
  coverImage,
  language = 'ar',
  isLoading = false,
  isNotFound = false,
  siteUrl = SITE_URL,
}: ListingMetaInput): MetaTagsConfig => {
  const isEn = language.startsWith('en');

  if (isNotFound) {
    return {
      title: isEn ? 'Listing Not Found' : 'الإعلان غير موجود',
      description: isEn
        ? 'This listing is no longer available on Souqna. Browse similar classified ads across Syria.'
        : 'هذا الإعلان لم يعد متاحاً على سوقنا. تصفح الإعلانات المشابهة في جميع المدن السورية.',
      type: 'website',
      noIndex: true,
      language,
      structuredData: null,
    };
  }

  const cleanTitle = normalizeSeoText(title);
  const cleanDescription = normalizeSeoText(description);
  const cleanCity = normalizeSeoText((location ?? '').split(',')[0]);
  const cleanCat = normalizeSeoText(categoryName);
  const cleanSub = normalizeSeoText(subCategoryName);

  if (!product || !cleanTitle) {
    return {
      title: isLoading
        ? isEn
          ? 'Loading Listing'
          : 'جارٍ تحميل الإعلان'
        : isEn
          ? 'Marketplace Listing'
          : 'إعلان على سوقنا',
      description: isEn
        ? 'View listing photos, price, details, and contact the seller directly on Souqna.'
        : DEFAULT_DESCRIPTION,
      type: 'product',
      language,
      structuredData: null,
    };
  }

  const canonicalPath = listingPath(product);
  const canonicalUrl = buildCanonicalUrl(canonicalPath, siteUrl);

  const compactTitle = truncateSeoText(cleanTitle, 55);
  const primaryTitle = formattedPrice ? `${compactTitle} — ${formattedPrice}` : compactTitle;
  const titleAlreadyHasCity =
    Boolean(cleanCity) &&
    cleanTitle.toLocaleLowerCase().includes(cleanCity.toLocaleLowerCase());
  const seoTitle = [primaryTitle, titleAlreadyHasCity ? '' : cleanCity]
    .filter(Boolean)
    .join(' | ');

  const conditionLabel =
    Number(product.condition) === CONDITION.NEW
      ? isEn
        ? 'New'
        : 'جديد'
      : Number(product.condition) === CONDITION.USED
        ? isEn
          ? 'Used'
          : 'مستعمل'
        : '';

  const contextParts = [
    formattedPrice,
    conditionLabel,
    cleanCity,
    cleanSub || cleanCat,
  ].filter(Boolean);

  let rawDescription: string;
  if (cleanDescription) {
    const prefix = contextParts.slice(0, 2).join(' · ');
    rawDescription =
      prefix && !cleanDescription.includes(prefix)
        ? `${prefix} — ${cleanDescription}`
        : cleanDescription;
  } else {
    const summaryPrefix = contextParts.join(' · ');
    rawDescription = isEn
      ? summaryPrefix
        ? `${cleanTitle} (${summaryPrefix}) for sale on Souqna. View photos and contact the seller directly.`
        : `${cleanTitle} for sale on Souqna Syria. View photos, details, and contact the seller directly.`
      : summaryPrefix
        ? `${cleanTitle} (${summaryPrefix}) للبيع على سوقنا. شاهد الصور والتفاصيل وتواصل مع البائع مباشرة.`
        : `${cleanTitle} للبيع على سوقنا سوريا. شاهد الصور والتفاصيل وتواصل مع البائع مباشرة.`;
  }

  const structuredData: JsonLdObject[] = [];
  const isSold = Number(product.status) === PRODUCT_STATUS.SOLD;

  if (isPublished(product.status) || isSold) {
    const images = (product.images ?? [])
      .map(img => mediaUrl(img.path))
      .filter((url): url is string => Boolean(url));

    const itemCondition =
      Number(product.condition) === CONDITION.NEW
        ? 'https://schema.org/NewCondition'
        : Number(product.condition) === CONDITION.USED
          ? 'https://schema.org/UsedCondition'
          : undefined;

    const numericPrice = Number(product.price);
    const offer: JsonLdObject = {
      '@type': 'Offer',
      ...(Number.isFinite(numericPrice) && numericPrice > 0 ? {price: numericPrice} : {}),
      priceCurrency: product.currency || 'USD',
      availability: isSold ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
      url: canonicalUrl,
      ...(itemCondition ? {itemCondition} : {}),
      ...(product.seller?.name
        ? {
            seller: {
              '@type': 'Person',
              name: product.seller.name,
            },
          }
        : {}),
    };

    structuredData.push({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: cleanTitle,
      description: truncateSeoText(cleanDescription || rawDescription, 500),
      ...(images.length ? {image: images} : coverImage ? {image: [coverImage]} : {}),
      ...(cleanCat ? {category: cleanCat} : {}),
      offers: offer,
    });
  }

  const breadcrumbItems: JsonLdObject[] = [
    {
      '@type': 'ListItem',
      position: 1,
      name: isEn ? 'Souqna' : 'سوقنا',
      item: buildCanonicalUrl('/', siteUrl),
    },
  ];
  let position = 2;
  if (product.categoryID && cleanCat) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: position++,
      name: cleanCat,
      item: buildCanonicalUrl(`/category/${product.categoryID}`, siteUrl),
    });
  }
  if (product.categoryID && product.subCategoryID && cleanSub) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: position++,
      name: cleanSub,
      item: buildCanonicalUrl(`/category/${product.categoryID}/${product.subCategoryID}`, siteUrl),
    });
  }
  breadcrumbItems.push({
    '@type': 'ListItem',
    position,
    name: cleanTitle,
    item: canonicalUrl,
  });

  structuredData.push({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems,
  });

  return {
    title: seoTitle,
    description: truncateSeoText(rawDescription, 160),
    canonicalPath,
    image: coverImage || DEFAULT_OG_IMAGE,
    type: 'product',
    noIndex: false,
    language,
    structuredData,
  };
};
