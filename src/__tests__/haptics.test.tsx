// @vitest-environment jsdom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {I18nextProvider} from 'react-i18next';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import i18n, {changeLanguage, initI18n} from '@/lib/i18n';
import {
  HAPTIC_PATTERNS,
  haptics,
  isHapticsSupported,
  triggerHaptic,
} from '@/lib/haptics';
import {ListingCard} from '@/components/listing/ListingCard';
import MessagesPage from '@/pages/MessagesPage';
import SellPage from '@/pages/SellPage';
import type {Category, Product, SubCategory} from '@/types';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

const CATEGORIES: Category[] = [
  {id: 'cat-prop', name: 'Property', ar_name: 'عقارات', image: null, status: 1},
  {id: 'cat-veh', name: 'Vehicle', ar_name: 'السيارات', image: null, status: 1},
];

const SUB_BY_CAT: Record<string, SubCategory[]> = {
  'cat-prop': [
    {
      id: 'sub-apt-rent',
      categoryID: 'cat-prop',
      name: 'Apartments for rent',
      ar_name: 'شقق للإيجار',
      image: null,
      status: 1,
    },
    {
      id: 'sub-apt-sale',
      categoryID: 'cat-prop',
      name: 'Apartments for sale',
      ar_name: 'شقق للبيع',
      image: null,
      status: 1,
    },
  ],
  'cat-veh': [
    {id: 'sub-cars', categoryID: 'cat-veh', name: 'Cars', ar_name: 'سيارات', image: null, status: 1},
  ],
};

const SAMPLE_PRODUCT: Product = {
  id: 'prod-42',
  userID: 'seller-2',
  categoryID: 'cat-prop',
  subCategoryID: 'sub-apt-sale',
  name: 'Sunny 3-Room Apartment',
  ar_name: 'شقة مشمسة 3 غرف',
  description: 'Bright apartment in Damascus',
  ar_description: 'شقة مشمسة في دمشق',
  price: 120000,
  currency: 'USD',
  status: 1,
  condition: 2,
  negotiable: false,
  contactInfo: '+963912345678',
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
  isFavorite: false,
};

const addFavoriteMock = vi.fn();
const removeFavoriteMock = vi.fn();
const fetchFavoritesMock = vi.fn();
const sendMessageMock = vi.fn();
const createProductMock = vi.fn();

vi.mock('@/lib/auth/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 'seller-1',
      name: 'Test Seller',
      email: 'seller@example.com',
      phone: '+963912345678',
      role: 2,
    },
    isAuthenticated: true,
    isSeller: true,
    becomeSeller: vi.fn(),
  }),
}));

vi.mock('@/components/ui/ToastProvider', () => ({
  useToast: () => ({show: vi.fn()}),
}));

vi.mock('@/lib/api/favorites', () => ({
  fetchFavorites: (...args: unknown[]) => fetchFavoritesMock(...args),
  addFavorite: (...args: unknown[]) => addFavoriteMock(...args),
  removeFavorite: (...args: unknown[]) => removeFavoriteMock(...args),
}));

vi.mock('@/hooks/useUnreadMessages', () => ({
  useConversations: () => ({
    conversations: [
      {
        id: 'conv-1',
        members: ['seller-1', 'buyer-2'],
        otherUserId: 'buyer-2',
        lastMessage: {text: 'Is this still available?', senderId: 'buyer-2'},
        unreadCount: 0,
        updatedAt: new Date(),
      },
    ],
    isLoading: false,
    error: null,
  }),
}));

vi.mock('@/lib/chat/chatService', () => ({
  fetchChatMembers: vi.fn(async () => [{id: 'buyer-2', name: 'Sami'}]),
  subscribeToMessages: vi.fn(
    (
      _conversationId: string,
      onUpdate: (messages: unknown[]) => void,
    ) => {
      onUpdate([]);
      return () => undefined;
    },
  ),
  markConversationAsRead: vi.fn(async () => undefined),
  sendMessage: (...args: unknown[]) => sendMessageMock(...args),
}));

vi.mock('@/hooks/useCategories', () => ({
  useCategories: () => ({
    categories: CATEGORIES,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useSubCategories: (categoryId?: string) => ({
    subCategories: categoryId ? SUB_BY_CAT[categoryId] ?? [] : [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useAllSubCategories: () => ({
    subCategories: Object.values(SUB_BY_CAT).flat(),
    byCategoryId: SUB_BY_CAT,
    isLoading: false,
    isError: false,
  }),
}));

vi.mock('@/lib/api/products', () => ({
  createProduct: (...args: unknown[]) => createProductMock(...args),
  updateProduct: vi.fn(),
  deleteProductImage: vi.fn(),
  fetchProduct: vi.fn(),
}));

vi.mock('@/lib/images', () => ({
  MAX_IMAGES: 10,
  validateImageFile: () => null,
  prepareImageForUpload: async (file: File) => file,
}));

const setInputValue = (input: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', {bubbles: true}));
  input.dispatchEvent(new Event('change', {bubbles: true}));
};

const flushMicrotasks = async () => {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 10));
  });
};

describe('haptics utility', () => {
  const originalVibrate = navigator.vibrate;
  const originalMatchMedia = window.matchMedia;

  const installVibrate = (impl: (pattern: VibratePattern) => boolean = () => true) => {
    const spy = vi.fn(impl);
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      writable: true,
      value: spy,
    });
    return spy;
  };

  const setReducedMotion = (reduced: boolean) => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: query.includes('prefers-reduced-motion') ? reduced : false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  };

  beforeEach(() => {
    setReducedMotion(false);
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      writable: true,
      value: originalVibrate,
    });
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
  });

  it('reports support accurately and dispatches semantic vibration patterns', () => {
    const vibrate = installVibrate();
    expect(isHapticsSupported()).toBe(true);

    expect(triggerHaptic('selection')).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.selection);

    expect(haptics.like()).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.medium);

    expect(haptics.unlike()).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.selection);

    expect(haptics.messageSent()).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.medium);

    expect(haptics.offerSubmitted()).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.success);

    expect(haptics.warning()).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.warning);

    expect(haptics.error()).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(HAPTIC_PATTERNS.error);
  });

  it('respects prefers-reduced-motion: reduce', () => {
    const vibrate = installVibrate();
    setReducedMotion(true);

    expect(haptics.like()).toBe(false);
    expect(haptics.offerSubmitted()).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('no-ops cleanly when navigator.vibrate is unavailable or throws', () => {
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      writable: true,
      value: undefined,
    });
    expect(isHapticsSupported()).toBe(false);
    expect(haptics.like()).toBe(false);

    installVibrate(() => {
      throw new Error('Blocked outside user gesture');
    });
    expect(haptics.messageSent()).toBe(false);
  });
});

describe('haptic feedback wired into key marketplace interactions', () => {
  let container: HTMLDivElement;
  let root: Root;
  let vibrateSpy: ReturnType<typeof vi.fn>;
  const originalVibrate = navigator.vibrate;
  const originalMatchMedia = window.matchMedia;

  beforeAll(async () => {
    await initI18n();
  });

  beforeEach(async () => {
    await changeLanguage('en');
    window.localStorage.clear();
    addFavoriteMock.mockReset().mockResolvedValue({success: true});
    removeFavoriteMock.mockReset().mockResolvedValue({success: true});
    fetchFavoritesMock.mockReset().mockResolvedValue([]);
    sendMessageMock.mockReset().mockResolvedValue(undefined);
    createProductMock.mockReset().mockResolvedValue({id: 'new-offer-99'});

    vibrateSpy = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      writable: true,
      value: vibrateSpy,
    });
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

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
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      writable: true,
      value: originalVibrate,
    });
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
  });

  it('triggers distinct haptic patterns when liking, unliking, and failing to save a listing', async () => {
    const queryClient = new QueryClient({
      defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
    });
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18n}>
            <MemoryRouter>
              <ListingCard product={SAMPLE_PRODUCT} />
            </MemoryRouter>
          </I18nextProvider>
        </QueryClientProvider>,
      );
    });
    await flushMicrotasks();

    const favButton = container.querySelector<HTMLButtonElement>('.listing-card__fav')!;
    expect(favButton).not.toBeNull();

    // Like listing
    fetchFavoritesMock.mockResolvedValue([SAMPLE_PRODUCT]);
    await act(async () => {
      favButton.click();
    });
    expect(vibrateSpy).toHaveBeenCalledWith(HAPTIC_PATTERNS.medium);
    await flushMicrotasks();

    // Unlike listing
    vibrateSpy.mockClear();
    fetchFavoritesMock.mockResolvedValue([]);
    await act(async () => {
      favButton.click();
    });
    expect(vibrateSpy).toHaveBeenCalledWith(HAPTIC_PATTERNS.selection);
    await flushMicrotasks();

    // Error on failed save triggers error pattern
    vibrateSpy.mockClear();
    addFavoriteMock.mockRejectedValueOnce(new Error('Network error'));
    await act(async () => {
      favButton.click();
    });
    await flushMicrotasks();
    expect(vibrateSpy).toHaveBeenCalledWith(HAPTIC_PATTERNS.medium);
    expect(vibrateSpy).toHaveBeenCalledWith(HAPTIC_PATTERNS.error);
  });

  it('triggers messageSent haptic on send and error haptic when sending fails', async () => {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18n}>
            <MemoryRouter initialEntries={['/messages/conv-1']}>
              <Routes>
                <Route path="/messages/:conversationId" element={<MessagesPage />} />
              </Routes>
            </MemoryRouter>
          </I18nextProvider>
        </QueryClientProvider>,
      );
    });
    await flushMicrotasks();

    const input = container.querySelector<HTMLInputElement>('#message-input')!;
    const form = container.querySelector<HTMLFormElement>('.messages__composer')!;
    expect(input).not.toBeNull();
    expect(form).not.toBeNull();

    await act(async () => {
      setInputValue(input, 'Hello, is the apartment still available?');
    });
    await act(async () => {
      form.dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
    });
    await flushMicrotasks();

    expect(sendMessageMock).toHaveBeenCalledTimes(1);
    expect(vibrateSpy).toHaveBeenCalledWith(HAPTIC_PATTERNS.medium);

    // Simulate failure
    vibrateSpy.mockClear();
    sendMessageMock.mockRejectedValueOnce(new Error('Offline'));
    await act(async () => {
      setInputValue(input, 'Second message');
    });
    await act(async () => {
      form.dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
    });
    await flushMicrotasks();

    expect(vibrateSpy).toHaveBeenCalledWith(HAPTIC_PATTERNS.medium);
    expect(vibrateSpy).toHaveBeenCalledWith(HAPTIC_PATTERNS.error);
  });

  it('triggers selection, validation error, and celebratory offerSubmitted haptics on SellPage', async () => {
    const queryClient = new QueryClient({
      defaultOptions: {queries: {retry: false}, mutations: {retry: false}},
    });

    // Step 1: category selection + validation error
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18n}>
            <MemoryRouter initialEntries={['/sell']}>
              <SellPage />
            </MemoryRouter>
          </I18nextProvider>
        </QueryClientProvider>,
      );
    });

    const propTab = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
      btn => btn.textContent?.includes('Property'),
    )!;
    await act(async () => {
      propTab.click();
    });
    expect(vibrateSpy).toHaveBeenCalledWith(HAPTIC_PATTERNS.selection);

    // Click Continue without picking a subcategory -> error haptic
    vibrateSpy.mockClear();
    const nextBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('.sell-actions button')).find(
      btn => btn.textContent?.includes('Continue') || btn.textContent?.includes('Next'),
    )!;
    await act(async () => {
      nextBtn.click();
    });
    expect(vibrateSpy).toHaveBeenCalledWith(HAPTIC_PATTERNS.error);

    // Pick subcategory -> selection haptic
    vibrateSpy.mockClear();
    const subBtn = container.querySelector<HTMLButtonElement>('.subcat-item')!;
    await act(async () => {
      subBtn.click();
    });
    expect(vibrateSpy).toHaveBeenCalledWith(HAPTIC_PATTERNS.selection);

    // Now test Publish flow using a saved draft at Step 1 (Photos) with valid cityId,
    // attach a photo, advance to Preview, and publish.
    act(() => {
      root.unmount();
    });
    root = createRoot(container);
    vibrateSpy.mockClear();

    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-photo');
    URL.revokeObjectURL = vi.fn();

    window.localStorage.setItem(
      'souqna.sellDraft',
      JSON.stringify({
        step: 1,
        form: {
          categoryID: 'cat-prop',
          subCategoryID: 'sub-apt-rent',
          name: 'Bright 3-room apartment in Malki',
          description: 'Fully furnished apartment with balcony and solar power.',
          price: '850',
          currency: 'USD',
          condition: '2',
          negotiable: true,
          contactInfo: '+963912345678',
          location: 'Damascus',
          lat: '33.5138',
          long: '36.2765',
          cityId: 1,
          customFields: {},
        },
      }),
    );

    try {
      await act(async () => {
        root.render(
          <QueryClientProvider client={queryClient}>
            <I18nextProvider i18n={i18n}>
              <MemoryRouter initialEntries={['/sell']}>
                <SellPage />
              </MemoryRouter>
            </I18nextProvider>
          </QueryClientProvider>,
        );
      });
      await flushMicrotasks();

      const fileInput = container.querySelector<HTMLInputElement>('input[type="file"]')!;
      expect(fileInput).not.toBeNull();
      const mockFile = new File(['img'], 'apartment.jpg', {type: 'image/jpeg'});
      Object.defineProperty(fileInput, 'files', {
        configurable: true,
        value: [mockFile],
      });
      await act(async () => {
        fileInput.dispatchEvent(new Event('change', {bubbles: true}));
      });
      await flushMicrotasks();

      // Advance Photos (1) -> Details (2) -> Location (4) -> Preview (5)
      for (let i = 0; i < 3; i += 1) {
        const primaryBtn = container.querySelector<HTMLButtonElement>('.sell-actions .btn--primary')!;
        await act(async () => {
          primaryBtn.click();
        });
        await flushMicrotasks();
      }

      vibrateSpy.mockClear();
      const publishBtn = container.querySelector<HTMLButtonElement>('.sell-actions .btn--primary')!;
      expect(publishBtn).not.toBeNull();
      await act(async () => {
        publishBtn.click();
      });
      await flushMicrotasks();

      expect(createProductMock).toHaveBeenCalledTimes(1);
      expect(vibrateSpy).toHaveBeenCalledWith(HAPTIC_PATTERNS.light);
      expect(vibrateSpy).toHaveBeenCalledWith(HAPTIC_PATTERNS.success);
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });
});
