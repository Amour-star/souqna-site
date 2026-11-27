// @vitest-environment jsdom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {I18nextProvider} from 'react-i18next';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import i18n, {changeLanguage, initI18n} from '@/lib/i18n';
import {categoryPriorityRank, sortCategoriesByPriority} from '@/lib/categories';
import {
  clearBrowsingHistory,
  deriveRecommendationSignal,
  recordBrowsedCategory,
  recordViewedListing,
} from '@/lib/browsingHistory';
import {
  detectMobilePlatform,
  dismissAppBanner,
  isAppBannerDismissed,
  storeLinkForPlatform,
} from '@/lib/mobilePlatform';
import {STORE_LINKS} from '@/lib/config';
import {MobileAppBanner} from '@/components/layout/MobileAppBanner';
import ListingPage from '@/pages/ListingPage';
import type {Category, Product} from '@/types';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

const mockAuthState = {
  user: null as {id: string; name: string; email: string} | null,
  isAuthenticated: false,
  isLoading: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  refreshUser: vi.fn(),
  setUser: vi.fn(),
};

const sampleProduct = {
  id: '42',
  userID: 'seller-99',
  name: 'Sunny 3-Room Apartment',
  ar_name: 'شقة مشمسة 3 غرف',
  description: 'Bright apartment in central Damascus.',
  ar_description: 'شقة مشمسة في وسط دمشق',
  price: 85000,
  currency: 'USD',
  condition: 2,
  negotiable: true,
  categoryID: 'cat-prop',
  subCategoryID: 'sub-apt',
  seller_id: 'seller-99',
  seller_phone: '+963912345678',
  location: 'Damascus',
  status: 1,
  images: [],
  created_at: new Date().toISOString(),
} as unknown as Product;

vi.mock('@/lib/auth/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

vi.mock('@/hooks/useFavorites', () => ({
  useFavorites: () => ({
    favorites: [],
    isFavorite: () => false,
    toggle: vi.fn(),
  }),
}));

vi.mock('@/components/ui/ToastProvider', () => ({
  useToast: () => ({show: vi.fn()}),
}));

vi.mock('@/lib/api/products', () => ({
  fetchProduct: vi.fn(async () => sampleProduct),
  fetchRelatedProducts: vi.fn(async () => []),
  recordProductView: vi.fn(async () => undefined),
  searchProducts: vi.fn(async () => ({data: [], totalRecords: 0})),
}));

let container: HTMLDivElement;
let root: Root;

beforeAll(async () => {
  await initI18n();
});

beforeEach(async () => {
  await changeLanguage('en');
  window.localStorage.clear();
  window.sessionStorage.clear();
  mockAuthState.isAuthenticated = false;
  mockAuthState.user = null;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe('category priority sorting (1. Properties, 2. Vehicles, then the rest)', () => {
  it('places Properties first, Vehicles second, and preserves order for all remaining categories', () => {
    const input: Category[] = [
      {id: '1', name: 'Electronics', ar_name: 'إلكترونيات', image: null},
      {id: '2', name: 'Jobs', ar_name: 'وظائف', image: null},
      {id: '3', name: 'Vehicles', ar_name: 'مركبات', image: null},
      {id: '4', name: 'Furniture', ar_name: 'أثاث', image: null},
      {id: '5', name: 'Property', ar_name: 'عقارات', image: null},
      {id: '6', name: 'Services', ar_name: 'خدمات', image: null},
    ];

    const sorted = sortCategoriesByPriority(input);
    expect(sorted.map(c => c.name)).toEqual([
      'Property',
      'Vehicles',
      'Electronics',
      'Jobs',
      'Furniture',
      'Services',
    ]);
  });

  it('recognizes Arabic-only Real Estate and Cars category names', () => {
    const input: Category[] = [
      {id: '10', name: 'Other', ar_name: 'أخرى', image: null},
      {id: '11', name: 'Auto', ar_name: 'سيارات', image: null},
      {id: '12', name: 'Estates', ar_name: 'عقارات', image: null},
    ];

    expect(categoryPriorityRank(input[2])).toBe(0);
    expect(categoryPriorityRank(input[1])).toBe(1);
    expect(categoryPriorityRank(input[0])).toBe(2);
    expect(sortCategoriesByPriority(input).map(c => c.id)).toEqual(['12', '11', '10']);
  });
});

describe('browsing history recommendation signals', () => {
  it('picks the most recent interest among viewed listings, browsed categories, and searches', () => {
    recordBrowsedCategory('cat-electronics', undefined, 1000);
    recordViewedListing(sampleProduct, 2000);

    const fromViewed = deriveRecommendationSignal(undefined, undefined, ['bike'], 1500);
    expect(fromViewed?.kind).toBe('viewed');
    expect(fromViewed?.categoryID).toBe('cat-prop');
    expect(fromViewed?.subCategoryID).toBe('sub-apt');
    expect(fromViewed?.excludeIds).toContain('42');

    const fromSearch = deriveRecommendationSignal(undefined, undefined, ['BMW X5'], 5000);
    expect(fromSearch?.kind).toBe('query');
    expect(fromSearch?.q).toBe('BMW X5');

    clearBrowsingHistory();
    expect(deriveRecommendationSignal(undefined, undefined, [], 0)).toBeNull();
  });
});

describe('mobile app download notification banner', () => {
  it('detects Android, iOS, iPadOS, and desktop platforms and returns the exact store links', () => {
    const androidUa =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36';
    const iphoneUa =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
    const ipadOsUa =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15';
    const desktopUa =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36';

    expect(detectMobilePlatform(androidUa, 5)).toBe('android');
    expect(storeLinkForPlatform('android')).toBe(STORE_LINKS.android);

    expect(detectMobilePlatform(iphoneUa, 5)).toBe('ios');
    expect(detectMobilePlatform(ipadOsUa, 5)).toBe('ios');
    expect(storeLinkForPlatform('ios')).toBe(STORE_LINKS.ios);

    expect(detectMobilePlatform(desktopUa, 0)).toBe('other');
    expect(storeLinkForPlatform('other')).toBeNull();
  });

  it('renders Google Play link for Android, App Store link for iOS, hides on desktop, and persists dismissal', () => {
    act(() => {
      root.render(
        <I18nextProvider i18n={i18n}>
          <MobileAppBanner platformOverride="android" />
        </I18nextProvider>,
      );
    });

    const androidLink = container.querySelector<HTMLAnchorElement>('.app-banner__cta');
    expect(androidLink?.getAttribute('href')).toBe(STORE_LINKS.android);

    act(() => {
      root.render(
        <I18nextProvider i18n={i18n}>
          <MobileAppBanner platformOverride="ios" />
        </I18nextProvider>,
      );
    });
    const iosLink = container.querySelector<HTMLAnchorElement>('.app-banner__cta');
    expect(iosLink?.getAttribute('href')).toBe(STORE_LINKS.ios);

    const dismissBtn = container.querySelector<HTMLButtonElement>('.app-banner__close')!;
    act(() => {
      dismissBtn.click();
    });
    expect(container.querySelector('.app-banner')).toBeNull();
    expect(isAppBannerDismissed()).toBe(true);

    // Desktop never shows the banner even when not dismissed.
    window.localStorage.clear();
    dismissAppBanner(Date.now() - 10 * 24 * 60 * 60 * 1000);
    act(() => {
      root.render(
        <I18nextProvider i18n={i18n}>
          <MobileAppBanner platformOverride="other" />
        </I18nextProvider>,
      );
    });
    expect(container.querySelector('.app-banner')).toBeNull();
  });
});

describe('ListingPage auth gate for call and message', () => {
  const LoginEcho = () => {
    const loc = useLocation();
    const state = loc.state as {from?: string; reason?: string} | null;
    return (
      <div data-testid="login-echo">
        {state?.reason ?? 'none'}|{state?.from ?? ''}
      </div>
    );
  };

  const renderListing = async () => {
    const queryClient = new QueryClient({
      defaultOptions: {queries: {retry: false}},
    });
    queryClient.setQueryData(['product', '42'], sampleProduct);
    queryClient.setQueryData(['related', '42'], []);
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18n}>
            <MemoryRouter initialEntries={['/listing/sunny-apartment-42']}>
              <Routes>
                <Route path="/listing/:slug" element={<ListingPage />} />
                <Route path="/login" element={<LoginEcho />} />
              </Routes>
            </MemoryRouter>
          </I18nextProvider>
        </QueryClientProvider>,
      );
      await Promise.resolve();
    });
    await vi.waitFor(() => {
      expect(container.querySelector('.listing-detail')).toBeTruthy();
    });
  };

  it('never exposes a tel: link when logged out and redirects to /login with reason=contact on call click', async () => {
    await renderListing();

    expect(container.querySelector('a[href^="tel:"]')).toBeNull();
    expect(container.textContent).not.toContain('+963912345678');

    const callBtn = Array.from(container.querySelectorAll('button')).find(btn =>
      btn.textContent?.includes('Log in to call seller'),
    );
    expect(callBtn).toBeTruthy();

    await act(async () => {
      callBtn!.click();
    });

    const echo = container.querySelector('[data-testid="login-echo"]');
    expect(echo?.textContent).toContain('contact|/listing/');
  });

  it('redirects to /login with reason=contact when an unauthenticated user clicks Message seller', async () => {
    await renderListing();

    const msgBtn = Array.from(container.querySelectorAll('button')).find(btn =>
      btn.textContent?.includes('Log in to message seller'),
    );
    expect(msgBtn).toBeTruthy();

    await act(async () => {
      msgBtn!.click();
    });

    const echo = container.querySelector('[data-testid="login-echo"]');
    expect(echo?.textContent).toContain('contact|/listing/');
  });

  it('reveals the clickable tel: phone link once the user is authenticated', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.user = {id: 'buyer-1', name: 'Buyer', email: 'buyer@example.com'};

    await renderListing();

    const showPhoneBtn = Array.from(container.querySelectorAll('button')).find(btn =>
      btn.textContent?.includes('Show phone number'),
    );
    expect(showPhoneBtn).toBeTruthy();

    await act(async () => {
      showPhoneBtn!.click();
    });

    const telLink = container.querySelector<HTMLAnchorElement>('a[href="tel:+963912345678"]');
    expect(telLink).toBeTruthy();
  });
});
