// @vitest-environment jsdom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {I18nextProvider} from 'react-i18next';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import i18n, {changeLanguage, initI18n} from '@/lib/i18n';
import {
  RECENT_SEARCHES_KEY,
  clearRecentSearches,
  readRecentSearches,
  rememberSearch,
  removeRecentSearch,
} from '@/hooks/useSearchFilters';
import SearchPage from '@/pages/SearchPage';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@/hooks/useCategories', () => ({
  useCategories: () => ({categories: [], isLoading: false, isError: false}),
  useSubCategories: () => ({subCategories: [], isLoading: false, isError: false}),
}));

vi.mock('@/hooks/useProductSearch', () => ({
  useProductSearch: () => ({
    data: {data: [], totalRecords: 0},
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

let container: HTMLDivElement;
let root: Root;

const setInputValue = (input: HTMLInputElement, value: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', {bubbles: true}));
};

const renderSearchPage = (initialEntry = '/search') => {
  const queryClient = new QueryClient({
    defaultOptions: {queries: {retry: false}},
  });

  act(() => {
    root.render(
      <QueryClientProvider client={queryClient}>
        <I18nextProvider i18n={i18n}>
          <MemoryRouter initialEntries={[initialEntry]}>
            <SearchPage />
          </MemoryRouter>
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
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  window.localStorage.clear();
});

describe('search history storage helpers', () => {
  it('keeps only the last 5 queries in most-recent-first order', () => {
    ['one', 'two', 'three', 'four', 'five', 'six'].forEach(term => rememberSearch(term));
    expect(readRecentSearches()).toEqual(['six', 'five', 'four', 'three', 'two']);
  });

  it('deduplicates queries case-insensitively and promotes repeated searches to the front', () => {
    rememberSearch('Toyota');
    rememberSearch('iPhone');
    const updated = rememberSearch('  toyota  ');

    expect(updated).toEqual(['toyota', 'iPhone']);
    expect(readRecentSearches()).toEqual(['toyota', 'iPhone']);
  });

  it('removes individual queries and clears all history cleanly', () => {
    rememberSearch('Damascus');
    rememberSearch('Aleppo');
    expect(removeRecentSearch('damascus')).toEqual(['Aleppo']);
    expect(clearRecentSearches()).toEqual([]);
    expect(window.localStorage.getItem(RECENT_SEARCHES_KEY)).toBeNull();
  });

  it('returns an empty list if localStorage contains invalid JSON', () => {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, '{broken');
    expect(readRecentSearches()).toEqual([]);
  });
});

describe('SearchPage search history UI', () => {
  it('displays saved queries as clickable tags below the search input and re-searches on click', () => {
    rememberSearch('Honda Civic');
    rememberSearch('Damascus apartment');

    renderSearchPage('/search');

    const tags = Array.from(container.querySelectorAll<HTMLButtonElement>('.search-history__tag'));
    expect(tags.map(btn => btn.textContent?.replace('↺', '').trim())).toEqual([
      'Damascus apartment',
      'Honda Civic',
    ]);

    act(() => {
      tags[1].click();
    });

    const input = container.querySelector<HTMLInputElement>('#search-page-input')!;
    expect(input.value).toBe('Honda Civic');
    expect(readRecentSearches()[0]).toBe('Honda Civic');
  });

  it('saves submitted searches (capped at 5) and supports dismissing or clearing tags', () => {
    renderSearchPage('/search');

    const input = container.querySelector<HTMLInputElement>('#search-page-input')!;
    const form = container.querySelector<HTMLFormElement>('.search-box__form')!;

    for (const term of ['q1', 'q2', 'q3', 'q4', 'q5', 'q6']) {
      act(() => {
        setInputValue(input, term);
      });
      act(() => {
        form.dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
      });
    }

    const tags = Array.from(container.querySelectorAll<HTMLButtonElement>('.search-history__tag'));
    expect(tags).toHaveLength(5);
    expect(tags.map(btn => btn.textContent?.replace('↺', '').trim())).toEqual([
      'q6',
      'q5',
      'q4',
      'q3',
      'q2',
    ]);

    const removeButtons = container.querySelectorAll<HTMLButtonElement>('.search-history__remove');
    act(() => {
      removeButtons[0].click();
    });
    expect(readRecentSearches()).toEqual(['q5', 'q4', 'q3', 'q2']);

    const clearBtn = container.querySelector<HTMLButtonElement>('.search-history__clear')!;
    act(() => {
      clearBtn.click();
    });
    expect(container.querySelector('.search-history')).toBeNull();
    expect(readRecentSearches()).toEqual([]);
  });
});
