// @vitest-environment jsdom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {I18nextProvider} from 'react-i18next';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import i18n, {changeLanguage, initI18n} from '@/lib/i18n';
import {routeSkeletonKind} from '@/lib/routeSkeleton';
import {
  CategoryPageSkeleton,
  MyListingsPageSkeleton,
  ProfilePageSkeleton,
  SearchPageSkeleton,
  SellerProfilePageSkeleton,
} from '@/components/listing/PageSkeletons';
import {RequireAuth} from '@/components/layout/RequireAuth';
import SearchPage from '@/pages/SearchPage';
import CategoryPage from '@/pages/CategoryPage';
import ProfilePage from '@/pages/ProfilePage';
import SellerProfilePage from '@/pages/SellerProfilePage';
import MyListingsPage from '@/pages/MyListingsPage';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

const mockUseCategories = vi.fn();
const mockUseSubCategories = vi.fn();
const mockUseAllSubCategories = vi.fn();
const mockUseProductSearch = vi.fn();
const mockUseAuth = vi.fn();
const mockUseFavorites = vi.fn();
const mockUseUnreadMessages = vi.fn();
const mockFetchMyProducts = vi.fn();
const mockFetchSellerDetails = vi.fn();
const mockFetchSellerProducts = vi.fn();

vi.mock('@/hooks/useCategories', () => ({
  useCategories: () => mockUseCategories(),
  useSubCategories: (categoryId?: string) => mockUseSubCategories(categoryId),
  useAllSubCategories: () => mockUseAllSubCategories(),
}));

vi.mock('@/hooks/useProductSearch', () => ({
  useProductSearch: (filters: unknown) => mockUseProductSearch(filters),
}));

vi.mock('@/lib/auth/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('@/hooks/useFavorites', () => ({
  useFavorites: () => mockUseFavorites(),
}));

vi.mock('@/hooks/useUnreadMessages', () => ({
  useUnreadMessages: () => mockUseUnreadMessages(),
}));

vi.mock('@/components/ui/ToastProvider', () => ({
  useToast: () => ({show: vi.fn()}),
}));

vi.mock('@/lib/api/products', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/products')>(
    '@/lib/api/products',
  );
  return {
    ...actual,
    fetchMyProducts: (...args: unknown[]) => mockFetchMyProducts(...args),
  };
});

vi.mock('@/lib/api/users', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/users')>(
    '@/lib/api/users',
  );
  return {
    ...actual,
    fetchSellerDetails: (...args: unknown[]) => mockFetchSellerDetails(...args),
    fetchSellerProducts: (...args: unknown[]) => mockFetchSellerProducts(...args),
  };
});

let container: HTMLDivElement;
let root: Root;

const renderWithProviders = (ui: React.ReactNode, initialEntry = '/') => {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}},
  });

  act(() => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <I18nextProvider i18n={i18n}>
          <MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter>
        </I18nextProvider>
      </QueryClientProvider>,
    );
  });
};

beforeAll(async () => {
  await initI18n();
});

beforeEach(async () => {
  await changeLanguage('en');
  window.localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);

  mockUseCategories.mockReturnValue({
    categories: [],
    isLoading: true,
    isError: false,
  });
  mockUseSubCategories.mockReturnValue({
    subCategories: [],
    isLoading: true,
    isError: false,
  });
  mockUseAllSubCategories.mockReturnValue({
    subCategories: [],
    byCategoryId: {},
    isLoading: true,
    isError: false,
  });
  mockUseProductSearch.mockReturnValue({
    data: undefined,
    isLoading: true,
    isError: false,
    refetch: vi.fn(),
  });
  mockUseAuth.mockReturnValue({
    user: {
      id: 'seller-1',
      name: 'Nour Seller',
      email: 'nour@example.com',
      role: 2,
      created_at: '2025-01-10T00:00:00Z',
    },
    isAuthenticated: true,
    isSeller: true,
    isLoading: false,
  });
  mockUseFavorites.mockReturnValue({
    favorites: [],
    isLoading: true,
    isError: false,
    refetch: vi.fn(),
    isFavorite: () => false,
    toggle: vi.fn(),
    isToggling: false,
  });
  mockUseUnreadMessages.mockReturnValue({
    unreadCount: 0,
    isLoading: true,
  });
  // Keep queries in pending state by default to verify loading skeletons deterministically.
  mockFetchMyProducts.mockReturnValue(new Promise(() => {}));
  mockFetchSellerDetails.mockReturnValue(new Promise(() => {}));
  mockFetchSellerProducts.mockReturnValue(new Promise(() => {}));
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  vi.clearAllMocks();
});

describe('routeSkeletonKind', () => {
  it('selects layout-matched skeletons for search, category, profile, my-listings, and seller-profile routes', () => {
    expect(routeSkeletonKind('/search')).toBe('search');
    expect(routeSkeletonKind('/search/')).toBe('search');
    expect(routeSkeletonKind('/category/4')).toBe('category');
    expect(routeSkeletonKind('/category/4/12')).toBe('category');
    expect(routeSkeletonKind('/profile')).toBe('profile');
    expect(routeSkeletonKind('/profile/')).toBe('profile');
    expect(routeSkeletonKind('/profile/listings')).toBe('my-listings');
    expect(routeSkeletonKind('/profile/listings/')).toBe('my-listings');
    expect(routeSkeletonKind('/seller/seller-42')).toBe('seller-profile');
    expect(routeSkeletonKind('/profile/settings')).toBe('default');
    expect(routeSkeletonKind('/profile/verification')).toBe('default');
    expect(routeSkeletonKind('/')).toBe('default');
    expect(routeSkeletonKind('/login')).toBe('default');
    expect(routeSkeletonKind('/listing/car-123')).toBe('default');
  });
});

describe('Route-level full-page skeleton screens', () => {
  it('renders SearchPageSkeleton with search box, tabs, filters, toolbar, and 12 card skeletons without a spinner', () => {
    renderWithProviders(<SearchPageSkeleton />);

    const status = container.querySelector('[role="status"]');
    expect(status?.getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('.spinner')).toBeNull();
    expect(container.querySelector('.search-box')).not.toBeNull();
    expect(container.querySelectorAll('.cat-tab--skeleton')).toHaveLength(7);
    expect(container.querySelector('.filters--skeleton')).not.toBeNull();
    expect(container.querySelectorAll('.listing-card')).toHaveLength(12);
    expect(container.querySelector('.subcat-drawer')).toBeNull();
  });

  it('renders CategoryPageSkeleton with heading, tabs, subcategory drawer, filters, and 12 card skeletons without a spinner', () => {
    renderWithProviders(<CategoryPageSkeleton />);

    const status = container.querySelector('[role="status"]');
    expect(status?.getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('.spinner')).toBeNull();
    expect(container.querySelector('.page-skeleton__heading')).not.toBeNull();
    expect(container.querySelectorAll('.cat-tab--skeleton')).toHaveLength(7);
    expect(container.querySelectorAll('.subcat-item--skeleton')).toHaveLength(8);
    expect(container.querySelector('.filters--skeleton')).not.toBeNull();
    expect(container.querySelectorAll('.listing-card')).toHaveLength(12);
  });

  it('renders ProfilePageSkeleton with identity header and 6 account link skeletons without a spinner', () => {
    renderWithProviders(<ProfilePageSkeleton />);

    const status = container.querySelector('[role="status"]');
    expect(status?.getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('.spinner')).toBeNull();
    expect(container.querySelector('.profile-identity--skeleton')).not.toBeNull();
    expect(container.querySelectorAll('.profile-link--skeleton')).toHaveLength(6);
  });

  it('renders SellerProfilePageSkeleton with identity header and 8 listing card skeletons without a spinner', () => {
    renderWithProviders(<SellerProfilePageSkeleton />);

    const status = container.querySelector('[role="status"]');
    expect(status?.getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('.spinner')).toBeNull();
    expect(container.querySelector('.profile-identity--skeleton')).not.toBeNull();
    expect(container.querySelectorAll('.listing-card')).toHaveLength(8);
  });

  it('renders MyListingsPageSkeleton with header and 4 listing row skeletons (media, body, actions) without a spinner', () => {
    renderWithProviders(<MyListingsPageSkeleton />);

    const status = container.querySelector('[role="status"]');
    expect(status?.getAttribute('aria-busy')).toBe('true');
    expect(container.querySelector('.spinner')).toBeNull();
    expect(container.querySelector('.my-listings-header')).not.toBeNull();
    expect(container.querySelectorAll('.my-listing--skeleton')).toHaveLength(4);
    expect(container.querySelectorAll('.my-listing__media--skeleton')).toHaveLength(4);
    expect(container.querySelectorAll('.my-listing__body--skeleton')).toHaveLength(4);
    expect(container.querySelectorAll('.my-listing__actions--skeleton')).toHaveLength(4);
  });

  it('renders the provided skeleton fallback in RequireAuth while auth is hydrating', () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isAuthenticated: false,
      isSeller: false,
      isLoading: true,
    });

    renderWithProviders(
      <RequireAuth fallback={<MyListingsPageSkeleton />}>
        <div>Protected content</div>
      </RequireAuth>,
      '/profile/listings',
    );

    expect(container.querySelector('.spinner')).toBeNull();
    expect(container.querySelectorAll('.my-listing--skeleton')).toHaveLength(4);
    expect(container.textContent).not.toContain('Protected content');
  });
});

describe('In-page progressive skeleton screens', () => {
  it('renders skeletons for category tabs, filter tree, toolbar count, and grid while SearchPage is fetching', () => {
    renderWithProviders(<SearchPage />, '/search');

    expect(container.querySelector('.spinner')).toBeNull();
    expect(container.querySelectorAll('.cat-tab--skeleton')).toHaveLength(7);
    expect(container.querySelectorAll('.cat-tree__skeleton-row')).toHaveLength(7);
    expect(container.querySelector('.search-toolbar__count-skeleton .skeleton')).not.toBeNull();
    expect(container.querySelectorAll('.listing-card')).toHaveLength(12);
  });

  it('renders heading, category tabs, subcategory drawer, filter tree, toolbar count, and grid skeletons while CategoryPage is fetching', () => {
    renderWithProviders(
      <Routes>
        <Route path="/category/:categoryId" element={<CategoryPage />} />
      </Routes>,
      '/category/10',
    );

    expect(container.querySelector('.spinner')).toBeNull();
    expect(container.querySelector('.page-skeleton__heading .skeleton')).not.toBeNull();
    expect(container.querySelector('h1')).toBeNull();
    expect(container.querySelectorAll('.cat-tab--skeleton')).toHaveLength(7);
    expect(container.querySelectorAll('.subcat-item--skeleton')).toHaveLength(8);
    expect(container.querySelectorAll('.cat-tree__skeleton-row')).toHaveLength(7);
    expect(container.querySelector('.search-toolbar__count-skeleton .skeleton')).not.toBeNull();
    expect(container.querySelectorAll('.listing-card')).toHaveLength(12);
  });

  it('renders subcategory drawer and sidebar sub-row skeletons on CategoryPage when categories loaded before subcategories', () => {
    mockUseCategories.mockReturnValue({
      categories: [{id: 10, name: 'Vehicles', ar_name: 'سيارات', status: 1}],
      isLoading: false,
      isError: false,
    });

    renderWithProviders(
      <Routes>
        <Route path="/category/:categoryId" element={<CategoryPage />} />
      </Routes>,
      '/category/10',
    );

    expect(container.querySelector('h1')?.textContent).toBe('Vehicles');
    expect(container.querySelectorAll('.subcat-item--skeleton')).toHaveLength(8);
    expect(container.querySelectorAll('.cat-tree__skeleton-subrow')).toHaveLength(5);
    expect(container.querySelectorAll('.listing-card')).toHaveLength(12);
  });

  it('renders ProfilePageSkeleton when auth is loading and inline count skeletons while account stats are fetching', () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isAuthenticated: false,
      isSeller: false,
      isLoading: true,
    });

    renderWithProviders(<ProfilePage />, '/profile');
    expect(container.querySelector('.spinner')).toBeNull();
    expect(container.querySelector('.profile-identity--skeleton')).not.toBeNull();
    expect(container.querySelectorAll('.profile-link--skeleton')).toHaveLength(6);

    // Once user is present, identity renders immediately while async counts show pill skeletons.
    mockUseAuth.mockReturnValue({
      user: {
        id: 'seller-1',
        name: 'Nour Seller',
        email: 'nour@example.com',
        role: 2,
      },
      isAuthenticated: true,
      isSeller: true,
      isLoading: false,
    });

    renderWithProviders(<ProfilePage />, '/profile');
    expect(container.querySelector('.spinner')).toBeNull();
    expect(container.querySelector('.profile-identity__name')?.textContent).toBe('Nour Seller');
    expect(container.querySelectorAll('.profile-link__count-skeleton')).toHaveLength(3);
  });

  it('renders ProfileIdentitySkeleton and ListingGridSkeleton on SellerProfilePage while fetching', () => {
    renderWithProviders(
      <Routes>
        <Route path="/seller/:sellerId" element={<SellerProfilePage />} />
      </Routes>,
      '/seller/seller-42',
    );

    expect(container.querySelector('.spinner')).toBeNull();
    expect(container.querySelector('.profile-identity--skeleton')).not.toBeNull();
    expect(container.querySelectorAll('.listing-card')).toHaveLength(8);
  });

  it('renders MyListingsListSkeleton with media, body, and action placeholders while MyListingsPage is fetching', () => {
    renderWithProviders(<MyListingsPage />, '/profile/listings');

    expect(container.querySelector('.spinner')).toBeNull();
    const status = container.querySelector('.my-listings--skeleton[role="status"]');
    expect(status?.getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('.my-listing--skeleton')).toHaveLength(4);
    expect(container.querySelectorAll('.my-listing__media--skeleton')).toHaveLength(4);
    expect(container.querySelectorAll('.my-listing__actions--skeleton')).toHaveLength(4);
  });

  it('renders an inline taxonomy skeleton on MyListingsPage when listings load before categories', async () => {
    mockFetchMyProducts.mockResolvedValue({
      data: [
        {
          id: 'prod-1',
          name: 'Damascus Apartment',
          price: 90000,
          currency: 'USD',
          status: 1,
          categoryID: 'cat-prop',
          subCategoryID: 'sub-apt',
          created_at: '2026-11-28T10:00:00Z',
          images: [],
        },
      ],
      totalRecords: 1,
    });

    renderWithProviders(<MyListingsPage />, '/profile/listings');

    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 25));
    });

    expect(container.querySelector('.my-listing__title')?.textContent).toBe('Damascus Apartment');
    expect(container.querySelector('.my-listing__taxonomy-skeleton .skeleton')).not.toBeNull();
  });
});
