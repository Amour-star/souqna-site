// @vitest-environment jsdom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {I18nextProvider} from 'react-i18next';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import i18n, {changeLanguage, initI18n} from '@/lib/i18n';
import {Header} from '@/components/layout/Header';
import {MobileFilterDrawer} from '@/components/listing/MobileFilterDrawer';
import ListingPage from '@/pages/ListingPage';
import type {Product} from '@/types';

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
  id: '77',
  userID: 'seller-55',
  name: 'Modern Golf GTI',
  ar_name: 'فولكس فاغن غولف جي تي آي',
  description: 'Clean hatchback in great condition.',
  ar_description: 'سيارة بحالة ممتازة.',
  price: 18500,
  currency: 'USD',
  condition: 2,
  negotiable: true,
  categoryID: 'cat-vehicles',
  subCategoryID: 'sub-cars',
  seller_id: 'seller-55',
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

vi.mock('@/hooks/useCategories', () => ({
  useCategories: () => ({
    categories: [{id: 'cat-vehicles', name: 'Vehicles', ar_name: 'مركبات', image: null}],
    isLoading: false,
  }),
  useAllSubCategories: () => ({
    byCategoryId: new Map(),
    isLoading: false,
  }),
}));

vi.mock('@/hooks/useUnreadMessages', () => ({
  useUnreadMessages: () => ({unreadCount: 0}),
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

const LocationEcho = () => {
  const {pathname} = useLocation();
  return <div data-testid="location-path">{pathname}</div>;
};

beforeAll(async () => {
  await initI18n();
});

beforeEach(async () => {
  await changeLanguage('en');
  mockAuthState.isAuthenticated = false;
  mockAuthState.user = null;
  document.body.style.overflow = '';
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  document.body.style.overflow = '';
});

describe('Header mobile search toggle', () => {
  it('toggles expandable mobile search bar and dismisses on Escape', async () => {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18n}>
            <MemoryRouter initialEntries={['/']}>
              <Header />
            </MemoryRouter>
          </I18nextProvider>
        </QueryClientProvider>,
      );
    });

    const toggle = container.querySelector<HTMLButtonElement>('.site-header__search-toggle');
    const form = container.querySelector<HTMLFormElement>('.site-header__search');
    const input = container.querySelector<HTMLInputElement>('#header-search');

    expect(toggle).not.toBeNull();
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(form?.classList.contains('site-header__search--open')).toBe(false);

    await act(async () => {
      toggle!.click();
    });

    expect(toggle?.getAttribute('aria-expanded')).toBe('true');
    expect(form?.classList.contains('site-header__search--open')).toBe(true);
    expect(document.activeElement).toBe(input);

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
    });

    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(form?.classList.contains('site-header__search--open')).toBe(false);
  });

  it('focuses #search-page-input instead of opening a duplicate bar on /search', async () => {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18n}>
            <MemoryRouter initialEntries={['/search']}>
              <Header />
              <input id="search-page-input" type="search" />
            </MemoryRouter>
          </I18nextProvider>
        </QueryClientProvider>,
      );
    });

    const pageInput = container.querySelector<HTMLInputElement>('#search-page-input')!;
    pageInput.scrollIntoView = vi.fn();

    const toggle = container.querySelector<HTMLButtonElement>('.site-header__search-toggle')!;
    const form = container.querySelector<HTMLFormElement>('.site-header__search')!;

    await act(async () => {
      toggle.click();
    });

    expect(form.classList.contains('site-header__search--open')).toBe(false);
    expect(document.activeElement).toBe(pageInput);
  });
});

describe('MobileFilterDrawer', () => {
  it('opens as an accessible dialog on mobile, locks body scroll, and closes on backdrop/Escape', async () => {
    Object.defineProperty(window, 'innerWidth', {value: 375, configurable: true});
    const onClose = vi.fn();
    const onClear = vi.fn();

    await act(async () => {
      root.render(
        <I18nextProvider i18n={i18n}>
          <MobileFilterDrawer
            id="test-filters"
            open={true}
            activeCount={2}
            resultsCount={14}
            onClose={onClose}
            onClear={onClear}>
            <div data-testid="filter-body">Filter controls</div>
          </MobileFilterDrawer>
        </I18nextProvider>,
      );
    });

    const dialog = container.querySelector<HTMLDivElement>('#test-filters');
    const backdrop = container.querySelector<HTMLDivElement>('.filters-backdrop');

    expect(dialog?.getAttribute('role')).toBe('dialog');
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.classList.contains('filters-panel--open')).toBe(true);
    expect(backdrop).not.toBeNull();
    expect(document.body.style.overflow).toBe('hidden');

    // Clear button fires onClear
    const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('.filters-sheet__footer button'));
    expect(buttons.length).toBe(2);
    await act(async () => {
      buttons[0].click();
    });
    expect(onClear).toHaveBeenCalledTimes(1);

    // Apply/results button fires onClose
    expect(buttons[1].textContent).toContain('14');
    await act(async () => {
      buttons[1].click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    // Backdrop click fires onClose
    await act(async () => {
      backdrop!.click();
    });
    expect(onClose).toHaveBeenCalledTimes(2);

    // Escape key fires onClose
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
    });
    expect(onClose).toHaveBeenCalledTimes(3);

    // Closing restores body overflow
    await act(async () => {
      root.render(
        <I18nextProvider i18n={i18n}>
          <MobileFilterDrawer
            id="test-filters"
            open={false}
            activeCount={0}
            onClose={onClose}>
            <div>Filter controls</div>
          </MobileFilterDrawer>
        </I18nextProvider>,
      );
    });
    expect(document.body.style.overflow).toBe('');
  });
});

describe('ListingPage sticky mobile CTA bar', () => {
  const renderListing = async () => {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18n}>
            <MemoryRouter initialEntries={['/listing/77']}>
              <Routes>
                <Route path="/listing/:slug" element={<ListingPage />} />
                <Route path="/login" element={<LocationEcho />} />
              </Routes>
            </MemoryRouter>
          </I18nextProvider>
        </QueryClientProvider>,
      );
    });
    await vi.waitFor(() => {
      expect(container.querySelector('.listing-mobile-cta')).not.toBeNull();
    });
  };

  it('displays price and auth-gated contact actions when signed out', async () => {
    await renderListing();
    const bar = container.querySelector<HTMLDivElement>('.listing-mobile-cta')!;
    expect(bar.textContent).toContain('$ 18,500');
    expect(bar.querySelector('a[href^="tel:"]')).toBeNull();

    const callBtn = bar.querySelector<HTMLButtonElement>('.listing-mobile-cta__call')!;
    await act(async () => {
      callBtn.click();
    });
    expect(container.querySelector('[data-testid="location-path"]')?.textContent).toBe('/login');
  });

  it('reveals tel: call link in sticky mobile CTA after signed-in user taps Call', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.user = {id: 'buyer-1', name: 'Nadia', email: 'nadia@example.com'};

    await renderListing();
    const bar = container.querySelector<HTMLDivElement>('.listing-mobile-cta')!;
    const callBtn = bar.querySelector<HTMLButtonElement>('.listing-mobile-cta__call')!;
    await act(async () => {
      callBtn.click();
    });

    const telLink = bar.querySelector<HTMLAnchorElement>('a[href^="tel:"]');
    expect(telLink).not.toBeNull();
    expect(telLink?.getAttribute('href')).toBe('tel:+963912345678');
  });
});
