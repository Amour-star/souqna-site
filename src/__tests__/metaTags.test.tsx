// @vitest-environment jsdom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {I18nextProvider} from 'react-i18next';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import i18n, {changeLanguage, initI18n} from '@/lib/i18n';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  buildCanonicalUrl,
  buildCategoryMeta,
  buildListingMeta,
  formatSeoTitle,
  truncateSeoText,
} from '@/lib/seoMeta';
import {MetaTags} from '@/components/seo/MetaTags';
import CategoryPage from '@/pages/CategoryPage';
import ListingPage from '@/pages/ListingPage';
import type {Product} from '@/types';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

const mockFetchProduct = vi.fn();
const mockFetchRelatedProducts = vi.fn();
const mockRecordProductView = vi.fn();

vi.mock('@/lib/api/products', () => ({
  fetchProduct: (id: string) => mockFetchProduct(id),
  fetchRelatedProducts: (id: string, catId?: string) => mockFetchRelatedProducts(id, catId),
  recordProductView: (id: string, userId: string) => mockRecordProductView(id, userId),
}));

vi.mock('@/hooks/useCategories', () => ({
  useCategories: () => ({
    categories: [
      {id: '10', name: 'Vehicles', ar_name: 'السيارات', image: 'categoryImages/cars.png', status: 1},
      {id: '20', name: 'Properties', ar_name: 'عقارات', image: null, status: 1},
    ],
    isLoading: false,
    isError: false,
  }),
  useSubCategories: (categoryId?: string) => ({
    subCategories:
      categoryId === '10'
        ? [{id: '101', categoryID: '10', name: 'SUVs', ar_name: 'دفع رباعي', image: null, status: 1}]
        : [],
    isLoading: false,
    isError: false,
  }),
}));

vi.mock('@/hooks/useProductSearch', () => ({
  useProductSearch: () => ({
    data: {data: [], totalRecords: 42},
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/lib/auth/AuthContext', () => ({
  useAuth: () => ({user: null, isAuthenticated: false}),
}));

vi.mock('@/hooks/useFavorites', () => ({
  useFavorites: () => ({isFavorite: () => false, toggle: vi.fn()}),
}));

vi.mock('@/components/ui/ToastProvider', () => ({
  useToast: () => ({show: vi.fn()}),
}));

const SAMPLE_PRODUCT: Product = {
  id: '42',
  userID: '7',
  categoryID: '10',
  subCategoryID: '101',
  name: 'Kia Sportage 2022',
  ar_name: 'كيا سبورتاج 2022',
  description: 'Clean family SUV with full service history in Aleppo, low mileage and original paint.',
  ar_description: 'سيارة عائلية نظيفة جداً بحالة الوكالة في حلب مع سجل صيانة كامل.',
  price: 18500,
  currency: 'USD',
  status: 1,
  condition: 2,
  negotiable: 1,
  contactInfo: '+963999000111',
  location: 'Aleppo, Syria',
  ar_location: 'حلب، سوريا',
  lat: null,
  long: null,
  date: null,
  expDate: null,
  created_at: '2026-10-01T10:00:00Z',
  updated_at: '2026-10-01T10:00:00Z',
  custom_fields: null,
  images: [{id: '1', productID: '42', path: 'productImages/kia.jpg'}],
  category: {id: '10', name: 'Vehicles', ar_name: 'السيارات', image: null},
  sub_category: {id: '101', categoryID: '10', name: 'SUVs', ar_name: 'دفع رباعي', image: null},
  seller: {id: '7', name: 'Omar', created_at: '2024-01-01T00:00:00Z'},
};

let container: HTMLDivElement;
let root: Root;

const getMeta = (selector: string) =>
  document.head.querySelector<HTMLMetaElement>(selector)?.getAttribute('content') ?? null;

const getCanonical = () =>
  document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.getAttribute('href') ?? null;

const getJsonLdBlocks = () =>
  Array.from(document.head.querySelectorAll('script[type="application/ld+json"]')).map(node =>
    JSON.parse(node.textContent || '{}'),
  );

beforeAll(async () => {
  await initI18n();
});

beforeEach(async () => {
  await changeLanguage('en');
  document.head.innerHTML = '';
  document.title = '';
  delete document.documentElement.dataset.ssrPath;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);

  mockFetchProduct.mockResolvedValue(SAMPLE_PRODUCT);
  mockFetchRelatedProducts.mockResolvedValue([]);
  mockRecordProductView.mockResolvedValue(undefined);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  vi.clearAllMocks();
});

describe('seoMeta pure builders', () => {
  it('normalizes canonical URLs without query params, hashes, or trailing slashes', () => {
    expect(buildCanonicalUrl('/category/10/?minPrice=500#top', 'https://www.souqna.net')).toBe(
      'https://www.souqna.net/category/10',
    );
    expect(buildCanonicalUrl('category//10/101/', 'https://www.souqna.net')).toBe(
      'https://www.souqna.net/category/10/101',
    );
    expect(buildCanonicalUrl('/', 'https://www.souqna.net')).toBe('https://www.souqna.net/');
    expect(buildCanonicalUrl('https://www.souqna.net/listing/car-42?ref=share')).toBe(
      'https://www.souqna.net/listing/car-42',
    );
  });

  it('truncates SEO descriptions cleanly at word boundaries and strips HTML tags', () => {
    const truncated = truncateSeoText(
      '<p>Spacious   apartment in central Damascus   with sunny balcony and modern kitchen ready for move-in.</p>',
      60,
    );
    expect(truncated.length).toBeLessThanOrEqual(60);
    expect(truncated.endsWith('…')).toBe(true);
    expect(truncated).not.toContain('<p>');
  });

  it('formats titles with localized brand suffixes without double-branding', () => {
    expect(formatSeoTitle('Vehicles for Sale in Syria', 'en')).toBe(
      'Vehicles for Sale in Syria | Souqna',
    );
    expect(formatSeoTitle('إعلانات عقارات في سوريا', 'ar')).toBe('إعلانات عقارات في سوريا | سوقنا');
    expect(formatSeoTitle('Souqna — Marketplace', 'en')).toBe('Souqna — Marketplace');
  });

  it('builds unique category & subcategory metadata with CollectionPage + BreadcrumbList JSON-LD', () => {
    const meta = buildCategoryMeta({
      categoryId: '10',
      subCategoryId: '101',
      categoryName: 'Vehicles',
      subCategoryName: 'SUVs',
      totalCount: 42,
      language: 'en',
      siteUrl: 'https://www.souqna.net',
    });

    expect(meta.title).toBe('SUVs — Vehicles in Syria');
    expect(meta.description).toContain('42');
    expect(meta.description).toContain('SUVs');
    expect(meta.canonicalPath).toBe('/category/10/101');
    const schemas = Array.isArray(meta.structuredData) ? meta.structuredData : [];
    expect(schemas.map(s => s['@type'])).toEqual(['CollectionPage', 'BreadcrumbList']);
  });

  it('builds unique listing metadata including fallback description, SoldOut availability, and BreadcrumbList', () => {
    const soldProduct: Product = {...SAMPLE_PRODUCT, status: 3, description: '', ar_description: ''};
    const meta = buildListingMeta({
      product: soldProduct,
      title: soldProduct.name,
      description: '',
      location: soldProduct.location ?? '',
      formattedPrice: '$18,500',
      categoryName: 'Vehicles',
      subCategoryName: 'SUVs',
      coverImage: 'https://backend.souqna.net/productImages/kia.jpg',
      language: 'en',
      siteUrl: 'https://www.souqna.net',
    });

    expect(meta.title).toBe('Kia Sportage 2022 — $18,500 | Aleppo');
    expect(meta.description).toContain('Kia Sportage 2022');
    expect(meta.description).toContain('$18,500');
    expect(meta.canonicalPath).toMatch(/^\/listing\/.*42$/);
    const schemas = Array.isArray(meta.structuredData) ? meta.structuredData : [];
    const productSchema = schemas.find(s => s['@type'] === 'Product') as {
      offers?: {availability?: string; itemCondition?: string};
    };
    expect(productSchema?.offers?.availability).toBe('https://schema.org/SoldOut');
    expect(productSchema?.offers?.itemCondition).toBe('https://schema.org/UsedCondition');
    expect(schemas.some(s => s['@type'] === 'BreadcrumbList')).toBe(true);
  });
});

describe('MetaTags component head management', () => {
  it('writes canonical, title, description, OpenGraph, Twitter, and JSON-LD tags and clears stale values on route changes', () => {
    act(() => {
      root.render(
        <MetaTags
          title="Kia Sportage 2022 — $18,500 | Aleppo"
          description="Clean family SUV in Aleppo."
          canonicalPath="/listing/kia-sportage-42?utm=test"
          image="https://backend.souqna.net/productImages/kia.jpg"
          type="product"
          language="en"
          structuredData={[
            {'@context': 'https://schema.org', '@type': 'Product', name: 'Kia Sportage 2022'},
            {'@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: []},
          ]}
        />,
      );
    });

    expect(document.title).toBe('Kia Sportage 2022 — $18,500 | Aleppo | Souqna');
    expect(getCanonical()).toBe('https://www.souqna.net/listing/kia-sportage-42');
    expect(getMeta('meta[name="description"]')).toBe('Clean family SUV in Aleppo.');
    expect(getMeta('meta[property="og:title"]')).toBe(
      'Kia Sportage 2022 — $18,500 | Aleppo | Souqna',
    );
    expect(getMeta('meta[property="og:url"]')).toBe('https://www.souqna.net/listing/kia-sportage-42');
    expect(getMeta('meta[property="og:type"]')).toBe('product');
    expect(getMeta('meta[property="og:image"]')).toBe(
      'https://backend.souqna.net/productImages/kia.jpg',
    );
    expect(getMeta('meta[property="og:locale"]')).toBe('en_US');
    expect(getMeta('meta[name="twitter:card"]')).toBe('summary_large_image');
    expect(getMeta('meta[name="twitter:title"]')).toBe(
      'Kia Sportage 2022 — $18,500 | Aleppo | Souqna',
    );
    expect(getMeta('meta[name="twitter:image"]')).toBe(
      'https://backend.souqna.net/productImages/kia.jpg',
    );
    expect(getJsonLdBlocks().map(item => item['@type'])).toEqual(['Product', 'BreadcrumbList']);

    // Re-render for a route with no custom image or description to confirm stale tags reset cleanly
    act(() => {
      root.render(<MetaTags title="Search" canonicalPath="/search" language="ar" />);
    });

    expect(document.title).toBe('Search | سوقنا');
    expect(getCanonical()).toBe('https://www.souqna.net/search');
    expect(getMeta('meta[name="description"]')).toBe(DEFAULT_DESCRIPTION);
    expect(getMeta('meta[property="og:image"]')).toBe(DEFAULT_OG_IMAGE);
    expect(getMeta('meta[name="twitter:image"]')).toBe(DEFAULT_OG_IMAGE);
    expect(getMeta('meta[property="og:locale"]')).toBe('ar_SY');
    expect(getJsonLdBlocks()).toEqual([]);
  });

  it('updates document head dynamically for CategoryPage and ListingPage routes', async () => {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18n}>
            <MemoryRouter key="category-route" initialEntries={['/category/10/101?minPrice=1000']}>
              <Routes>
                <Route path="/category/:categoryId/:subCategoryId" element={<CategoryPage />} />
              </Routes>
            </MemoryRouter>
          </I18nextProvider>
        </QueryClientProvider>,
      );
    });

    expect(document.title).toBe('SUVs — Vehicles in Syria | Souqna');
    expect(getCanonical()).toBe('https://www.souqna.net/category/10/101');
    expect(getMeta('meta[name="description"]')).toContain('SUVs');
    expect(getJsonLdBlocks().map(item => item['@type'])).toEqual([
      'CollectionPage',
      'BreadcrumbList',
    ]);

    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18n}>
            <MemoryRouter key="listing-route" initialEntries={['/listing/kia-sportage-2022-42']}>
              <Routes>
                <Route path="/listing/:slug" element={<ListingPage />} />
              </Routes>
            </MemoryRouter>
          </I18nextProvider>
        </QueryClientProvider>,
      );
    });

    await vi.waitFor(() => {
      expect(document.title).toBe('Kia Sportage 2022 — $ 18,500 | Aleppo | Souqna');
    });

    expect(getCanonical()).toMatch(/^https:\/\/www\.souqna\.net\/listing\/.*42$/);
    expect(getMeta('meta[property="og:type"]')).toBe('product');
    expect(getMeta('meta[name="description"]')).toContain('Clean family SUV');
    expect(getJsonLdBlocks().map(item => item['@type'])).toEqual(['Product', 'BreadcrumbList']);
  });
});
