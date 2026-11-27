// @vitest-environment jsdom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {I18nextProvider} from 'react-i18next';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import i18n, {changeLanguage, initI18n} from '@/lib/i18n';
import {routeSkeletonKind} from '@/lib/routeSkeleton';
import {CategoryPageSkeleton, SearchPageSkeleton} from '@/components/listing/PageSkeletons';
import SearchPage from '@/pages/SearchPage';
import CategoryPage from '@/pages/CategoryPage';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

const mockUseCategories = vi.fn();
const mockUseSubCategories = vi.fn();
const mockUseProductSearch = vi.fn();

vi.mock('@/hooks/useCategories', () => ({
  useCategories: () => mockUseCategories(),
  useSubCategories: (categoryId?: string) => mockUseSubCategories(categoryId),
}));

vi.mock('@/hooks/useProductSearch', () => ({
  useProductSearch: (filters: unknown) => mockUseProductSearch(filters),
}));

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
  mockUseProductSearch.mockReturnValue({
    data: undefined,
    isLoading: true,
    isError: false,
    refetch: vi.fn(),
  });
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  vi.clearAllMocks();
});

describe('routeSkeletonKind', () => {
  it('selects layout-matched skeletons for search and category routes and default elsewhere', () => {
    expect(routeSkeletonKind('/search')).toBe('search');
    expect(routeSkeletonKind('/search/')).toBe('search');
    expect(routeSkeletonKind('/category/4')).toBe('category');
    expect(routeSkeletonKind('/category/4/12')).toBe('category');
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
});
