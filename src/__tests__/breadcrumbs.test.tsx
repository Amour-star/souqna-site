// @vitest-environment jsdom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {I18nextProvider} from 'react-i18next';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import i18n, {changeLanguage, initI18n} from '@/lib/i18n';
import {buildMarketplaceBreadcrumbs, matchListingIdFromPath} from '@/lib/breadcrumbs';
import {MarketplaceBreadcrumbs} from '@/components/layout/MarketplaceBreadcrumbs';
import type {Category, Product, SubCategory} from '@/types';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

const CATEGORIES: Category[] = [
  {id: 'cat-prop', name: 'Property', ar_name: 'عقارات', image: null},
  {id: 'cat-veh', name: 'Vehicles', ar_name: 'السيارات', image: null},
  {id: 'cat-elec', name: 'Electronics', ar_name: 'إلكترونيات', image: null},
];

const SUBCATEGORIES: Record<string, SubCategory[]> = {
  'cat-prop': [
    {
      id: 'sub-apt',
      categoryID: 'cat-prop',
      name: 'Apartments for Sale',
      ar_name: 'شقق للبيع',
      image: null,
    },
  ],
  'cat-veh': [
    {
      id: 'sub-sedan',
      categoryID: 'cat-veh',
      name: 'Sedan',
      ar_name: 'سيدان',
      image: null,
    },
  ],
};

const SAMPLE_LISTING = {
  id: '77',
  userID: 'seller-1',
  categoryID: 'cat-prop',
  subCategoryID: 'sub-apt',
  name: 'Sunny 3-Room Apartment in Malki',
  ar_name: 'شقة مشمسة 3 غرف في المالكي',
  description: 'Bright and spacious.',
  ar_description: 'شقة واسعة.',
  price: 95000,
  currency: 'USD',
  status: 1,
  condition: 2,
  negotiable: true,
  contactInfo: null,
  location: 'Damascus',
  ar_location: 'دمشق',
  lat: null,
  long: null,
  date: null,
  expDate: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  custom_fields: null,
  images: [],
} as Product;

const LABELS_EN = {
  home: 'Home',
  allCategories: 'All categories',
  listingFallback: 'Listing',
};

const LABELS_AR = {
  home: 'الرئيسية',
  allCategories: 'كل الأقسام',
  listingFallback: 'إعلان',
};

vi.mock('@/hooks/useCategories', () => ({
  useCategories: () => ({categories: CATEGORIES, isLoading: false, isError: false}),
  useAllSubCategories: () => ({
    subCategories: Object.values(SUBCATEGORIES).flat(),
    byCategoryId: SUBCATEGORIES,
    isLoading: false,
    isError: false,
  }),
}));

vi.mock('@/lib/api/products', () => ({
  fetchProduct: vi.fn(async () => SAMPLE_LISTING),
}));

let container: HTMLDivElement;
let root: Root;

beforeAll(async () => {
  await initI18n();
});

beforeEach(async () => {
  await changeLanguage('en');
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

describe('buildMarketplaceBreadcrumbs pure resolver', () => {
  it('returns empty list on Home and non-hierarchy account/auth routes', () => {
    for (const path of ['/', '/login', '/profile', '/messages', '/sell']) {
      expect(
        buildMarketplaceBreadcrumbs({
          pathname: path,
          search: '',
          categories: CATEGORIES,
          subCategoriesByCategoryId: SUBCATEGORIES,
          language: 'en',
          labels: LABELS_EN,
        }),
      ).toEqual([]);
    }
  });

  it('builds category and subcategory trails with linkable parent crumbs', () => {
    expect(
      buildMarketplaceBreadcrumbs({
        pathname: '/category/cat-prop',
        search: '',
        categories: CATEGORIES,
        subCategoriesByCategoryId: SUBCATEGORIES,
        language: 'en',
        labels: LABELS_EN,
      }),
    ).toEqual([
      {label: 'Home', to: '/'},
      {label: 'All categories', to: '/search'},
      {label: 'Property', to: undefined},
    ]);

    expect(
      buildMarketplaceBreadcrumbs({
        pathname: '/category/cat-prop/sub-apt',
        search: '',
        categories: CATEGORIES,
        subCategoriesByCategoryId: SUBCATEGORIES,
        language: 'ar',
        labels: LABELS_AR,
      }),
    ).toEqual([
      {label: 'الرئيسية', to: '/'},
      {label: 'كل الأقسام', to: '/search'},
      {label: 'عقارات', to: '/category/cat-prop'},
      {label: 'شقق للبيع'},
    ]);
  });

  it('builds full Home → All categories → Category → Subcategory → Listing trail for listings', () => {
    expect(matchListingIdFromPath('/listing/sunny-apartment-77')).toBe('77');
    expect(matchListingIdFromPath('/category/cat-prop')).toBeNull();

    expect(
      buildMarketplaceBreadcrumbs({
        pathname: '/listing/sunny-apartment-77',
        search: '',
        categories: CATEGORIES,
        subCategoriesByCategoryId: SUBCATEGORIES,
        product: SAMPLE_LISTING,
        language: 'en',
        labels: LABELS_EN,
      }),
    ).toEqual([
      {label: 'Home', to: '/'},
      {label: 'All categories', to: '/search'},
      {label: 'Property', to: '/category/cat-prop'},
      {label: 'Apartments for Sale', to: '/category/cat-prop/sub-apt'},
      {label: 'Sunny 3-Room Apartment in Malki'},
    ]);

    // Graceful fallback while product is still loading
    expect(
      buildMarketplaceBreadcrumbs({
        pathname: '/listing/sunny-apartment-77',
        search: '',
        categories: CATEGORIES,
        subCategoriesByCategoryId: SUBCATEGORIES,
        product: null,
        language: 'en',
        labels: LABELS_EN,
      }),
    ).toEqual([
      {label: 'Home', to: '/'},
      {label: 'All categories', to: '/search'},
      {label: 'Listing'},
    ]);
  });

  it('builds search and city hierarchy trails dynamically', () => {
    expect(
      buildMarketplaceBreadcrumbs({
        pathname: '/search',
        search: '?category=cat-veh&subcategory=sub-sedan&q=Toyota',
        categories: CATEGORIES,
        subCategoriesByCategoryId: SUBCATEGORIES,
        language: 'en',
        labels: LABELS_EN,
      }),
    ).toEqual([
      {label: 'Home', to: '/'},
      {label: 'All categories', to: '/search'},
      {label: 'Vehicles', to: '/category/cat-veh'},
      {label: 'Sedan', to: '/category/cat-veh/sub-sedan'},
      {label: 'Toyota'},
    ]);

    expect(
      buildMarketplaceBreadcrumbs({
        pathname: '/city/damascus/cat-prop',
        search: '?subcategory=sub-apt',
        categories: CATEGORIES,
        subCategoriesByCategoryId: SUBCATEGORIES,
        language: 'en',
        labels: LABELS_EN,
      }),
    ).toEqual([
      {label: 'Home', to: '/'},
      {label: 'Damascus', to: '/city/damascus'},
      {label: 'Property', to: '/city/damascus/cat-prop'},
      {label: 'Apartments for Sale'},
    ]);
  });
});

describe('MarketplaceBreadcrumbs dynamic navigation', () => {
  const RouteEcho = () => {
    const loc = useLocation();
    return <div data-testid="route-path">{loc.pathname}</div>;
  };

  it('dynamically updates as users backtrack from a listing to its subcategory and parent category', async () => {
    const queryClient = new QueryClient({
      defaultOptions: {queries: {retry: false}},
    });
    queryClient.setQueryData(['product', '77'], SAMPLE_LISTING);

    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18n}>
            <MemoryRouter initialEntries={['/listing/sunny-apartment-77']}>
              <MarketplaceBreadcrumbs />
              <Routes>
                <Route path="*" element={<RouteEcho />} />
              </Routes>
            </MemoryRouter>
          </I18nextProvider>
        </QueryClientProvider>,
      );
      await Promise.resolve();
    });

    const getCrumbTexts = () =>
      Array.from(container.querySelectorAll('.breadcrumbs__item')).map(el =>
        el.textContent?.trim(),
      );

    expect(getCrumbTexts()).toEqual([
      'Home',
      'All categories',
      'Property',
      'Apartments for Sale',
      'Sunny 3-Room Apartment in Malki',
    ]);

    // Click Subcategory crumb to backtrack from listing -> subcategory
    const subLink = Array.from(container.querySelectorAll<HTMLAnchorElement>('.breadcrumbs__link')).find(
      link => link.textContent === 'Apartments for Sale',
    );
    expect(subLink).toBeTruthy();

    await act(async () => {
      subLink!.click();
    });

    expect(container.querySelector('[data-testid="route-path"]')?.textContent).toBe(
      '/category/cat-prop/sub-apt',
    );
    expect(getCrumbTexts()).toEqual([
      'Home',
      'All categories',
      'Property',
      'Apartments for Sale',
    ]);

    // Click Parent Category crumb to backtrack -> category
    const catLink = Array.from(container.querySelectorAll<HTMLAnchorElement>('.breadcrumbs__link')).find(
      link => link.textContent === 'Property',
    );
    expect(catLink).toBeTruthy();

    await act(async () => {
      catLink!.click();
    });

    expect(container.querySelector('[data-testid="route-path"]')?.textContent).toBe(
      '/category/cat-prop',
    );
    expect(getCrumbTexts()).toEqual(['Home', 'All categories', 'Property']);

    // Click Home crumb -> hides breadcrumb bar on '/'
    const homeLink = container.querySelector<HTMLAnchorElement>('.breadcrumbs__link')!;
    await act(async () => {
      homeLink.click();
    });

    expect(container.querySelector('[data-testid="route-path"]')?.textContent).toBe('/');
    expect(container.querySelector('.breadcrumb-bar')).toBeNull();
  });
});
